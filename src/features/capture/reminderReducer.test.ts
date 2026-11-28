import { describe, it, expect } from 'vitest';
import {
  INITIAL_REMINDER_STATE,
  reminderReducer,
  type ReminderConfig,
} from './reminderReducer';

const cfg: ReminderConfig = {
  enabled: true,
  delayMs: 60_000,
  intervalMs: 30_000,
  maxRepeats: 3,
};

describe('reminderReducer', () => {
  it('fires first alert at exact delay and resets on INPUT', () => {
    let s = INITIAL_REMINDER_STATE;
    s = reminderReducer(s, { type: 'INPUT', hasContent: true, config: cfg }, 1_000);
    expect(s.status).toBe('Drafting');
    expect(s.nextAlertAt).toBe(61_000);

    // 1 ms before delay -> still Drafting
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 60_999);
    expect(s.status).toBe('Drafting');
    expect(s.alertSeq).toBe(0);

    // More input resets timer
    s = reminderReducer(s, { type: 'INPUT', hasContent: true, config: cfg }, 60_999);
    expect(s.nextAlertAt).toBe(120_999);

    // At exact new delay -> Alerting
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 120_999);
    expect(s.status).toBe('Alerting');
    expect(s.alertSeq).toBe(1);
    expect(s.repeatCount).toBe(0);
    expect(s.nextAlertAt).toBe(150_999);
  });

  it('repeats at interval and moves to Stale after max repeats', () => {
    let s = reminderReducer(
      INITIAL_REMINDER_STATE,
      { type: 'INPUT', hasContent: true, config: cfg },
      0
    );
    // Initial alert at 60s
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 60_000);
    expect(s.status).toBe('Alerting');
    expect(s.alertSeq).toBe(1);

    // Repeat 1 at 90s
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 90_000);
    expect(s.status).toBe('Alerting');
    expect(s.repeatCount).toBe(1);
    expect(s.alertSeq).toBe(2);

    // Repeat 2 at 120s
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 120_000);
    expect(s.status).toBe('Alerting');
    expect(s.repeatCount).toBe(2);
    expect(s.alertSeq).toBe(3);

    // Repeat 3 at 150s
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 150_000);
    expect(s.status).toBe('Alerting');
    expect(s.repeatCount).toBe(3);
    expect(s.alertSeq).toBe(4);

    // After maxRepeats (3), next tick goes Stale without another alert
    s = reminderReducer(s, { type: 'TICK', config: cfg }, 180_000);
    expect(s.status).toBe('Stale');
    expect(s.nextAlertAt).toBeNull();
    expect(s.alertSeq).toBe(4);
  });

  it('handles SAVE and DISCARD from Drafting, Alerting, and Stale', () => {
    const drafting = reminderReducer(
      INITIAL_REMINDER_STATE,
      { type: 'INPUT', hasContent: true, config: cfg },
      0
    );
    expect(reminderReducer(drafting, { type: 'SAVE' }, 5_000).status).toBe('Idle');

    const alerting = reminderReducer(drafting, { type: 'TICK', config: cfg }, 60_000);
    expect(alerting.status).toBe('Alerting');
    expect(reminderReducer(alerting, { type: 'SAVE' }, 65_000).status).toBe('Idle');

    let stale = alerting;
    stale = reminderReducer(stale, { type: 'TICK', config: cfg }, 90_000);
    stale = reminderReducer(stale, { type: 'TICK', config: cfg }, 120_000);
    stale = reminderReducer(stale, { type: 'TICK', config: cfg }, 150_000);
    stale = reminderReducer(stale, { type: 'TICK', config: cfg }, 180_000);
    expect(stale.status).toBe('Stale');
    expect(reminderReducer(stale, { type: 'SAVE' }, 200_000).status).toBe('Idle');
    expect(reminderReducer(stale, { type: 'DISCARD' }, 200_000).status).toBe('Idle');
  });

  it('resumes from stored nextAlertAt on reload and produces only one alert after a long gap', () => {
    const restored = reminderReducer(
      INITIAL_REMINDER_STATE,
      {
        type: 'RESTORE',
        hasContent: true,
        config: cfg,
        savedState: {
          status: 'Drafting',
          lastInputAt: 1_000,
          nextAlertAt: 61_000,
          repeatCount: 0,
        },
      },
      20_000
    );
    expect(restored.nextAlertAt).toBe(61_000);

    // Long hidden-tab gap: wakes up 10 minutes late at 600_000
    const afterGap = reminderReducer(restored, { type: 'TICK', config: cfg }, 600_000);
    expect(afterGap.status).toBe('Alerting');
    expect(afterGap.alertSeq).toBe(1); // exactly one alert, never a burst
    expect(afterGap.nextAlertAt).toBe(630_000);
  });
});
