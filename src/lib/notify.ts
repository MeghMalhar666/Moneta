import type { Settings } from '../types/moneta';

let audioCtx: AudioContext | null = null;
let audioUnlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  return audioCtx;
}

/**
 * Plays a gentle two-note warm chime using Web Audio API (no external mp3 asset needed).
 * Requires prior unlockAudio() interaction in browsers with autoplay restrictions.
 */
export async function playSoftChime(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = [523.25, 659.25]; // C5 -> E5 soft chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.5);
    });
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(): void {
  if (audioUnlocked) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    audioUnlocked = true;
  } catch {
    // Ignore audio unlock errors
  }
}

export function vibrateAlert(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([300, 150, 300]);
    } catch {
      // Ignore unsupported vibration
    }
  }
}

export function setUnsavedAppBadge(active: boolean): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (active && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(1);
    } else if (!active && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge();
    }
  } catch {
    // Ignore badge errors
  }
}

export async function showHiddenTabNotification(draftText: string): Promise<void> {
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const snippet = draftText.trim().slice(0, 80) || 'You have an unsaved photo note.';
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification('You have an unsaved note', {
          body: snippet,
          tag: 'moneta-draft',
          requireInteraction: true,
        });
        return;
      }
    }
    new Notification('You have an unsaved note', {
      body: snippet,
      tag: 'moneta-draft',
    });
  } catch {
    // Ignore notification errors
  }
}

export function fireReminderAlertEffects(params: {
  draftText: string;
  settings: Pick<Settings, 'vibration_enabled' | 'sound_enabled'>;
}): void {
  if (params.settings.vibration_enabled) {
    vibrateAlert();
  }
  if (params.settings.sound_enabled) {
    void playSoftChime();
  }
  setUnsavedAppBadge(true);
  void showHiddenTabNotification(params.draftText);
}

export function clearReminderAlertEffects(): void {
  setUnsavedAppBadge(false);
}
