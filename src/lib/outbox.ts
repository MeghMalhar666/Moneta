import { del, entries, get, set } from 'idb-keyval';
import { create } from 'zustand';
import { dataAdapter, type CreateEntryInput, type DataAdapter, type UpdateEntryInput } from './data';
import { uuid } from './ids';
import type { OutboxItem, OutboxKind, OutboxPhotoPayload } from '../types/moneta';

const OUTBOX_PREFIX = 'outbox:';
export const BACKOFF_MS = [2_000, 5_000, 15_000, 60_000] as const;

export function getBackoffMs(attempts: number): number {
  const idx = Math.min(Math.max(attempts - 1, 0), BACKOFF_MS.length - 1);
  return BACKOFF_MS[idx] ?? 60_000;
}

interface OutboxState {
  items: OutboxItem[];
  pendingEntryIds: Set<string>;
  isFlushing: boolean;
  lastError: string | null;
  setItems: (items: OutboxItem[]) => void;
  setFlushing: (v: boolean) => void;
}

export const useOutboxStore = create<OutboxState>((setState) => ({
  items: [],
  pendingEntryIds: new Set<string>(),
  isFlushing: false,
  lastError: null,
  setItems: (items) => {
    const pendingEntryIds = new Set<string>();
    let lastError: string | null = null;
    for (const item of items) {
      if (
        (item.kind === 'create_entry' || item.kind === 'update_entry') &&
        typeof item.payload.id === 'string'
      ) {
        pendingEntryIds.add(item.payload.id);
      }
      if (item.lastError) lastError = item.lastError;
    }
    setState({ items, pendingEntryIds, lastError });
  },
  setFlushing: (isFlushing) => setState({ isFlushing }),
}));

export async function loadOutboxItems(): Promise<OutboxItem[]> {
  const all = await entries<string, OutboxItem>();
  const items = all
    .filter(([k]) => typeof k === 'string' && k.startsWith(OUTBOX_PREFIX))
    .map(([, v]) => v)
    .sort((a, b) => a.createdAt - b.createdAt);
  useOutboxStore.getState().setItems(items);
  return items;
}

export async function executeOutboxItem(adapter: DataAdapter, item: OutboxItem): Promise<void> {
  const p = item.payload;
  switch (item.kind) {
    case 'create_entry': {
      const photos = (item.photoBlobs ?? []).map((pb) => ({
        id: pb.id,
        storage_path: pb.storage_path,
        blob: pb.blob,
        width: pb.width,
        height: pb.height,
      }));
      await adapter.createEntry({
        ...(p as unknown as Omit<CreateEntryInput, 'photos'>),
        photos,
      });
      return;
    }
    case 'update_entry': {
      const addedPhotos = (item.photoBlobs ?? []).map((pb) => ({
        id: pb.id,
        storage_path: pb.storage_path,
        blob: pb.blob,
        width: pb.width,
        height: pb.height,
      }));
      await adapter.updateEntry({
        ...(p as unknown as Omit<UpdateEntryInput, 'addedPhotos'>),
        addedPhotos,
      });
      return;
    }
    case 'soft_delete_entry':
      await adapter.softDeleteEntry(p.id as string, p.deletedAt as string);
      return;
    case 'restore_entry':
      await adapter.restoreEntry(p.id as string);
      return;
    case 'purge_entry':
      await adapter.purgeEntry(p.id as string);
      return;
    case 'create_tag':
      await adapter.createTag(p as { id: string; name: string; color: string });
      return;
    case 'update_tag':
      await adapter.updateTag(p.id as string, p.patch as { name?: string; color?: string });
      return;
    case 'delete_tag':
      await adapter.deleteTag(p.id as string);
      return;
    case 'merge_tags':
      await adapter.mergeTags(p.fromId as string, p.toId as string);
      return;
    case 'create_palace':
      await adapter.createPalace(
        p as Parameters<DataAdapter['createPalace']>[0]
      );
      return;
    case 'update_palace':
      await adapter.updatePalace(
        p.id as string,
        p.patch as { name?: string; description?: string | null }
      );
      return;
    case 'delete_palace':
      await adapter.deletePalace(p.id as string);
      return;
    case 'upsert_node':
      await adapter.upsertNode(p as Parameters<DataAdapter['upsertNode']>[0]);
      return;
    case 'delete_node':
      await adapter.deleteNode(p.nodeId as string);
      return;
    case 'restore_node':
      await adapter.restoreNode(p as Parameters<DataAdapter['restoreNode']>[0]);
      return;
    case 'create_edge':
      await adapter.createEdge(p as Parameters<DataAdapter['createEdge']>[0]);
      return;
    case 'delete_edge':
      await adapter.deleteEdge(p.edgeId as string);
      return;
    case 'link_entry':
      await adapter.linkEntryToNode(p.nodeId as string, p.entryId as string);
      return;
    case 'unlink_entry':
      await adapter.unlinkEntryFromNode(p.nodeId as string, p.entryId as string);
      return;
    case 'update_settings':
      await adapter.upsertSettings(p as Parameters<DataAdapter['upsertSettings']>[0]);
      return;
  }
}

export interface FlushOptions {
  now?: number;
  adapter?: DataAdapter;
  executor?: (item: OutboxItem) => Promise<void>;
  isOnline?: () => boolean;
}

let flushInFlight: Promise<number> | null = null;
let processorStarted = false;
let intervalId: number | null = null;

export async function enqueueOutbox(params: {
  id?: string;
  kind: OutboxKind;
  payload: Record<string, unknown>;
  photoBlobs?: OutboxPhotoPayload[];
  flushImmediately?: boolean;
  now?: number;
}): Promise<OutboxItem> {
  const now = params.now ?? Date.now();
  const item: OutboxItem = {
    id: params.id ?? uuid(),
    kind: params.kind,
    payload: params.payload,
    photoBlobs: params.photoBlobs,
    attempts: 0,
    nextAttemptAt: now,
    lastError: null,
    createdAt: now,
  };
  await set(`${OUTBOX_PREFIX}${item.id}`, item);
  await loadOutboxItems();

  if (params.flushImmediately !== false) {
    void flushOutbox();
  }
  return item;
}

/**
 * Cancels a pending create_entry outbox item if it has not been delivered yet.
 * Returns true if the item was still queued and removed before delivery.
 */
export async function cancelPendingCreateEntry(entryId: string): Promise<boolean> {
  const items = await loadOutboxItems();
  const match = items.find(
    (item) => item.kind === 'create_entry' && item.payload.id === entryId
  );
  if (!match) return false;
  const exists = await get(`${OUTBOX_PREFIX}${match.id}`);
  if (!exists) return false;
  await del(`${OUTBOX_PREFIX}${match.id}`);
  await loadOutboxItems();
  return true;
}

export async function flushOutbox(options: FlushOptions = {}): Promise<number> {
  if (flushInFlight) return flushInFlight;

  const runner = async (): Promise<number> => {
    const checkOnline =
      options.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));
    if (!checkOnline()) {
      await loadOutboxItems();
      return 0;
    }

    useOutboxStore.getState().setFlushing(true);
    let processedCount = 0;
    try {
      const items = await loadOutboxItems();
      const now = options.now ?? Date.now();
      const exec =
        options.executor ?? ((it: OutboxItem) => executeOutboxItem(options.adapter ?? dataAdapter, it));

      for (const item of items) {
        if (!checkOnline()) break;
        if (item.nextAttemptAt > now) {
          // Process strictly in order: stop at the first item waiting for backoff
          break;
        }
        try {
          await exec(item);
          await del(`${OUTBOX_PREFIX}${item.id}`);
          processedCount += 1;
        } catch (err) {
          const attempts = item.attempts + 1;
          const backoff = getBackoffMs(attempts);
          const message = err instanceof Error ? err.message : String(err);
          const updated: OutboxItem = {
            ...item,
            attempts,
            nextAttemptAt: now + backoff,
            lastError: message,
          };
          await set(`${OUTBOX_PREFIX}${item.id}`, updated);
          // Preserve strict FIFO ordering: halt remaining items until head succeeds
          break;
        }
      }
      await loadOutboxItems();
      return processedCount;
    } finally {
      useOutboxStore.getState().setFlushing(false);
    }
  };

  flushInFlight = runner().finally(() => {
    flushInFlight = null;
  });
  return flushInFlight;
}

export function startOutboxProcessor(): () => void {
  if (processorStarted || typeof window === 'undefined') {
    return () => {};
  }
  processorStarted = true;
  void loadOutboxItems().then(() => flushOutbox());

  const handleOnline = () => {
    void flushOutbox();
  };
  window.addEventListener('online', handleOnline);

  intervalId = window.setInterval(() => {
    if (useOutboxStore.getState().items.length > 0) {
      void flushOutbox();
    }
  }, 30_000);

  return () => {
    processorStarted = false;
    window.removeEventListener('online', handleOnline);
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  };
}
