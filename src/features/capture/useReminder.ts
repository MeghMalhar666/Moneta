import { del, get, set } from 'idb-keyval';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { clearReminderAlertEffects, fireReminderAlertEffects, unlockAudio } from '../../lib/notify';
import type { Settings } from '../../types/moneta';
import {
  INITIAL_REMINDER_STATE,
  reminderReducer,
  type ReminderConfig,
  type ReminderState,
} from './reminderReducer';
import { useDraftStore } from './useDraft';

const REMINDER_KEY = 'reminder:state';

interface ReminderStore {
  state: ReminderState;
  config: ReminderConfig;
  settingsSnap: Pick<Settings, 'vibration_enabled' | 'sound_enabled'>;
  hydrated: boolean;
  isTestAlert: boolean;
  setConfigFromSettings: (settings: Settings) => void;
  dispatch: (
    event: Parameters<typeof reminderReducer>[1],
    now?: number
  ) => ReminderState;
  hydrate: (hasContent: boolean) => Promise<void>;
  clearTestAlert: () => void;
}

function persistState(state: ReminderState): void {
  if (state.status === 'Idle') {
    void del(REMINDER_KEY);
  } else {
    void set(REMINDER_KEY, {
      status: state.status,
      lastInputAt: state.lastInputAt,
      nextAlertAt: state.nextAlertAt,
      repeatCount: state.repeatCount,
    });
  }
}

export const useReminderStore = create<ReminderStore>((setState, getState) => ({
  state: INITIAL_REMINDER_STATE,
  config: {
    enabled: true,
    delayMs: 60_000,
    intervalMs: 30_000,
    maxRepeats: 3,
  },
  settingsSnap: {
    vibration_enabled: true,
    sound_enabled: false,
  },
  hydrated: false,
  isTestAlert: false,

  setConfigFromSettings: (settings) => {
    const prev = getState().config;
    const nextDelay = settings.reminder_delay_seconds * 1000;
    const nextInterval = settings.reminder_interval_seconds * 1000;
    const sameConfig =
      prev.enabled === settings.reminder_enabled &&
      prev.delayMs === nextDelay &&
      prev.intervalMs === nextInterval &&
      prev.maxRepeats === settings.reminder_max_repeats;

    setState({
      config: sameConfig
        ? prev
        : {
            enabled: settings.reminder_enabled,
            delayMs: nextDelay,
            intervalMs: nextInterval,
            maxRepeats: settings.reminder_max_repeats,
          },
      settingsSnap: {
        vibration_enabled: settings.vibration_enabled,
        sound_enabled: settings.sound_enabled,
      },
    });
  },

  dispatch: (event, now = Date.now()) => {
    const prev = getState().state;
    const next = reminderReducer(prev, event, now);
    const shouldClearTest =
      getState().isTestAlert && event.type !== 'TICK';
    if (next !== prev || shouldClearTest) {
      setState({
        state: next,
        isTestAlert: shouldClearTest ? false : getState().isTestAlert,
      });
      persistState(next);

      if (next.alertSeq > prev.alertSeq) {
        const draftText = useDraftStore.getState().draft.text;
        fireReminderAlertEffects({
          draftText,
          settings: getState().settingsSnap,
        });
      }
      if (next.status === 'Idle') {
        clearReminderAlertEffects();
      }
    }
    return next;
  },

  hydrate: async (hasContent) => {
    if (getState().hydrated) return;
    const saved = await get<Partial<ReminderState>>(REMINDER_KEY);
    const next = reminderReducer(
      INITIAL_REMINDER_STATE,
      {
        type: 'RESTORE',
        hasContent,
        config: getState().config,
        savedState: saved,
      },
      Date.now()
    );
    setState({ state: next, hydrated: true });
    persistState(next);
  },

  clearTestAlert: () => {
    setState({ isTestAlert: false, state: INITIAL_REMINDER_STATE });
  },
}));

let reminderHookMounted = false;

export function useReminder(settings?: Settings) {
  const state = useReminderStore((s) => s.state);
  const config = useReminderStore((s) => s.config);
  const dispatch = useReminderStore((s) => s.dispatch);
  const setConfigFromSettings = useReminderStore((s) => s.setConfigFromSettings);
  const hydrate = useReminderStore((s) => s.hydrate);

  const draft = useDraftStore((s) => s.draft);
  const draftHydrated = useDraftStore((s) => s.hydrated);
  const hasDraft = draft.text.length > 0 || draft.photos.length > 0;

  const isLockHolderRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const lastSeenInputRef = useRef<number | null>(null);

  useEffect(() => {
    if (settings) {
      setConfigFromSettings(settings);
    }
  }, [settings, setConfigFromSettings]);

  // Hydrate reminder once draft is hydrated
  useEffect(() => {
    if (!draftHydrated) return;
    void hydrate(hasDraft);
  }, [draftHydrated, hasDraft, hydrate]);

  // React to draft input changes
  useEffect(() => {
    if (!draftHydrated) return;
    if (!hasDraft) {
      const cur = useReminderStore.getState();
      if (!cur.isTestAlert && cur.state.status !== 'Idle') {
        dispatch({ type: 'DISCARD' });
      }
      lastSeenInputRef.current = null;
      return;
    }
    if (draft.lastInputAt !== null && draft.lastInputAt !== lastSeenInputRef.current) {
      lastSeenInputRef.current = draft.lastInputAt;
      dispatch({ type: 'INPUT', hasContent: true, config }, draft.lastInputAt);
    }
  }, [draftHydrated, hasDraft, draft.lastInputAt, config, dispatch]);

  // Audio unlock on first interaction
  useEffect(() => {
    const onFirstInteract = () => unlockAudio();
    window.addEventListener('pointerdown', onFirstInteract, { once: true, passive: true });
    window.addEventListener('keydown', onFirstInteract, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstInteract);
      window.removeEventListener('keydown', onFirstInteract);
    };
  }, []);

  // Wake Lock management while a draft exists and page is visible
  useEffect(() => {
    const releaseWakeLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Ignore
        }
        wakeLockRef.current = null;
      }
    };

    const requestWakeLock = async () => {
      if (!hasDraft || document.visibilityState !== 'visible') return;
      if (!('wakeLock' in navigator)) return;
      try {
        if (!wakeLockRef.current) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
          wakeLockRef.current.addEventListener('release', () => {
            wakeLockRef.current = null;
          });
        }
      } catch {
        // Ignore wakeLock denial
      }
    };

    if (hasDraft) {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }

    const onVis = () => {
      if (document.visibilityState === 'visible' && hasDraft) {
        void requestWakeLock();
      } else {
        void releaseWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void releaseWakeLock();
    };
  }, [hasDraft]);

  // Single 1s interval + Web Locks + visibilitychange/focus catch-up
  useEffect(() => {
    if (reminderHookMounted) return;
    reminderHookMounted = true;

    let cancelled = false;
    if ('locks' in navigator && typeof navigator.locks.request === 'function') {
      void navigator.locks.request('moneta-reminder', () => {
        if (cancelled) return Promise.resolve();
        isLockHolderRef.current = true;
        return new Promise<void>(() => {
          // Held until tab closes or unloads
        });
      });
    } else {
      isLockHolderRef.current = true;
    }

    const runTick = () => {
      if (!isLockHolderRef.current) return;
      const store = useReminderStore.getState();
      store.dispatch({ type: 'TICK', config: store.config }, Date.now());
    };

    const timer = window.setInterval(runTick, 1000);
    window.addEventListener('focus', runTick);
    document.addEventListener('visibilitychange', runTick);

    return () => {
      cancelled = true;
      reminderHookMounted = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', runTick);
      document.removeEventListener('visibilitychange', runTick);
    };
  }, []);

  const keepEditing = () => {
    if (useReminderStore.getState().isTestAlert) {
      useReminderStore.getState().clearTestAlert();
      return;
    }
    dispatch({ type: 'KEEP_EDITING', config: useReminderStore.getState().config }, Date.now());
  };

  const reset = () => {
    dispatch({ type: 'SAVE' }, Date.now());
  };

  const triggerTestAlert = () => {
    const store = useReminderStore.getState();
    const cur = store.state;
    const now = Date.now();
    useReminderStore.setState({
      state: {
        status: 'Alerting',
        lastInputAt: cur.lastInputAt ?? now,
        nextAlertAt: now + store.config.intervalMs,
        repeatCount: 0,
        alertSeq: cur.alertSeq + 1,
      },
    });
    fireReminderAlertEffects({
      draftText: useDraftStore.getState().draft.text || 'Test reminder from Moneta',
      settings: store.settingsSnap,
    });
  };

  return {
    state,
    repeatCount: state.repeatCount,
    keepEditing,
    reset,
    triggerTestAlert,
  };
}

export function triggerTestAlert(): void {
  const store = useReminderStore.getState();
  const cur = store.state;
  const now = Date.now();
  useReminderStore.setState({
    isTestAlert: true,
    state: {
      status: 'Alerting',
      lastInputAt: cur.lastInputAt ?? now,
      nextAlertAt: now + store.config.intervalMs,
      repeatCount: 0,
      alertSeq: cur.alertSeq + 1,
    },
  });
  fireReminderAlertEffects({
    draftText: useDraftStore.getState().draft.text || 'Test reminder from Moneta',
    settings: store.settingsSnap,
  });
}
