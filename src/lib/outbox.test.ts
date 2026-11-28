import { describe, it, expect, beforeEach } from 'vitest';
import { clear } from 'idb-keyval';
import {
  BACKOFF_MS,
  enqueueOutbox,
  flushOutbox,
  getBackoffMs,
  loadOutboxItems,
} from './outbox';
import type { OutboxItem } from '../types/moneta';

describe('outbox', () => {
  beforeEach(async () => {
    await clear();
  });

  it('computes backoff schedule 2s, 5s, 15s, 60s, then 60s', () => {
    expect(BACKOFF_MS).toEqual([2_000, 5_000, 15_000, 60_000]);
    expect(getBackoffMs(1)).toBe(2_000);
    expect(getBackoffMs(2)).toBe(5_000);
    expect(getBackoffMs(3)).toBe(15_000);
    expect(getBackoffMs(4)).toBe(60_000);
    expect(getBackoffMs(8)).toBe(60_000);
  });

  it('retries failed items with backoff and preserves strict FIFO order', async () => {
    await enqueueOutbox({
      id: 'item-1',
      kind: 'create_tag',
      payload: { id: 't1', name: 'first', color: '#9A3B26' },
      flushImmediately: false,
      now: 1_000,
    });
    await enqueueOutbox({
      id: 'item-2',
      kind: 'create_tag',
      payload: { id: 't2', name: 'second', color: '#3F5B3A' },
      flushImmediately: false,
      now: 1_001,
    });

    const delivered: string[] = [];
    let failFirst = true;

    const executor = async (item: OutboxItem) => {
      if (item.id === 'item-1' && failFirst) {
        throw new Error('Network down');
      }
      delivered.push(item.id);
    };

    // Attempt 1 at t=1_000: item-1 fails -> backoff 2_000ms (nextAttemptAt = 3_000), item-2 does not jump ahead
    const count1 = await flushOutbox({ now: 1_000, executor, isOnline: () => true });
    expect(count1).toBe(0);
    expect(delivered).toEqual([]);

    const afterFail = await loadOutboxItems();
    expect(afterFail).toHaveLength(2);
    expect(afterFail[0].attempts).toBe(1);
    expect(afterFail[0].nextAttemptAt).toBe(3_000);
    expect(afterFail[0].lastError).toBe('Network down');

    // Attempt 2 at t=2_500 (before backoff expires): nothing runs
    const count2 = await flushOutbox({ now: 2_500, executor, isOnline: () => true });
    expect(count2).toBe(0);

    // Attempt 3 at t=3_000 with network recovered: both deliver in FIFO order
    failFirst = false;
    const count3 = await flushOutbox({ now: 3_000, executor, isOnline: () => true });
    expect(count3).toBe(2);
    expect(delivered).toEqual(['item-1', 'item-2']);
    expect(await loadOutboxItems()).toHaveLength(0);
  });

  it('uses idempotent client IDs on retry and pauses while offline', async () => {
    await enqueueOutbox({
      id: 'entry-op-1',
      kind: 'create_entry',
      payload: { id: 'client-uuid-1', text: 'Blue tablet' },
      flushImmediately: false,
      now: 5_000,
    });

    // Offline does not increment attempts or deliver
    const offlineCount = await flushOutbox({
      now: 5_000,
      isOnline: () => false,
      executor: async () => {
        throw new Error('Should not run offline');
      },
    });
    expect(offlineCount).toBe(0);
    const queued = await loadOutboxItems();
    expect(queued[0].attempts).toBe(0);

    // Re-send delivers with the exact same client UUID
    const seenIds: string[] = [];
    const onlineCount = await flushOutbox({
      now: 5_000,
      isOnline: () => true,
      executor: async (item) => {
        seenIds.push(item.payload.id as string);
      },
    });
    expect(onlineCount).toBe(1);
    expect(seenIds).toEqual(['client-uuid-1']);
  });
});
