export type ReminderStatus = 'Idle' | 'Drafting' | 'Alerting' | 'Stale';

export interface ReminderConfig {
  enabled: boolean;
  delayMs: number;
  intervalMs: number;
  maxRepeats: number;
}

export interface ReminderState {
  status: ReminderStatus;
  lastInputAt: number | null;
  nextAlertAt: number | null;
  repeatCount: number;
  alertSeq: number;
}

export type ReminderEvent =
  | { type: 'INPUT'; hasContent: boolean; config: ReminderConfig }
  | { type: 'TICK'; config: ReminderConfig }
  | { type: 'KEEP_EDITING'; config: ReminderConfig }
  | { type: 'SAVE' }
  | { type: 'DISCARD' }
  | {
      type: 'RESTORE';
      hasContent: boolean;
      config: ReminderConfig;
      savedState?: Partial<Pick<ReminderState, 'status' | 'lastInputAt' | 'nextAlertAt' | 'repeatCount'>>;
    };

export const INITIAL_REMINDER_STATE: ReminderState = {
  status: 'Idle',
  lastInputAt: null,
  nextAlertAt: null,
  repeatCount: 0,
  alertSeq: 0,
};

export function reminderReducer(
  state: ReminderState,
  event: ReminderEvent,
  now: number
): ReminderState {
  switch (event.type) {
    case 'INPUT': {
      if (!event.hasContent) {
        return {
          ...INITIAL_REMINDER_STATE,
          alertSeq: state.alertSeq,
        };
      }
      return {
        status: 'Drafting',
        lastInputAt: now,
        nextAlertAt: event.config.enabled ? now + event.config.delayMs : null,
        repeatCount: 0,
        alertSeq: state.alertSeq,
      };
    }

    case 'KEEP_EDITING': {
      if (state.status === 'Idle') return state;
      return {
        status: 'Drafting',
        lastInputAt: now,
        nextAlertAt: event.config.enabled ? now + event.config.delayMs : null,
        repeatCount: 0,
        alertSeq: state.alertSeq,
      };
    }

    case 'TICK': {
      if (!event.config.enabled) return state;
      if (state.status === 'Idle' || state.status === 'Stale') return state;
      if (state.nextAlertAt === null || now < state.nextAlertAt) return state;

      if (state.status === 'Drafting') {
        return {
          status: 'Alerting',
          lastInputAt: state.lastInputAt,
          nextAlertAt: now + event.config.intervalMs,
          repeatCount: 0,
          alertSeq: state.alertSeq + 1,
        };
      }

      // Already Alerting: fire next repeat if under maxRepeats, otherwise transition to Stale
      const nextRepeat = state.repeatCount + 1;
      if (nextRepeat > event.config.maxRepeats) {
        return {
          status: 'Stale',
          lastInputAt: state.lastInputAt,
          nextAlertAt: null,
          repeatCount: state.repeatCount,
          alertSeq: state.alertSeq,
        };
      }

      return {
        status: 'Alerting',
        lastInputAt: state.lastInputAt,
        nextAlertAt: now + event.config.intervalMs,
        repeatCount: nextRepeat,
        alertSeq: state.alertSeq + 1,
      };
    }

    case 'SAVE':
    case 'DISCARD': {
      return {
        ...INITIAL_REMINDER_STATE,
        alertSeq: state.alertSeq,
      };
    }

    case 'RESTORE': {
      if (!event.hasContent) {
        return {
          ...INITIAL_REMINDER_STATE,
          alertSeq: state.alertSeq,
        };
      }
      const saved = event.savedState;
      if (saved && saved.status && saved.status !== 'Idle') {
        return {
          status: saved.status,
          lastInputAt: saved.lastInputAt ?? now,
          nextAlertAt:
            saved.status === 'Stale'
              ? null
              : (saved.nextAlertAt ?? (event.config.enabled ? now + event.config.delayMs : null)),
          repeatCount: saved.repeatCount ?? 0,
          alertSeq: state.alertSeq,
        };
      }
      return {
        status: 'Drafting',
        lastInputAt: now,
        nextAlertAt: event.config.enabled ? now + event.config.delayMs : null,
        repeatCount: 0,
        alertSeq: state.alertSeq,
      };
    }
  }
}
