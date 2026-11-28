import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { create } from 'zustand';
import { X } from 'lucide-react';
import { uuid } from '../lib/ids';

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  linkTo?: string;
  linkLabel?: string;
  durationMs: number;
  onExpire?: () => void | Promise<void>;
}

interface ToastState {
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, 'id' | 'durationMs'> & { durationMs?: number }) => string;
  dismissToast: (id: string, triggerExpire?: boolean) => void;
  triggerAction: (id: string) => void;
}

const timers = new Map<string, number>();

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  showToast: (input) => {
    const id = uuid();
    const durationMs = input.durationMs ?? (input.actionLabel ? 8_000 : 4_500);
    const item: ToastItem = { ...input, id, durationMs };

    const previous = get().toasts;
    for (const old of previous) {
      const h = timers.get(old.id);
      if (h !== undefined && typeof window !== 'undefined') {
        window.clearTimeout(h);
        timers.delete(old.id);
      }
      if (old.onExpire) void old.onExpire();
    }
    set({ toasts: [item] });

    if (typeof window !== 'undefined') {
      const handle = window.setTimeout(() => {
        get().dismissToast(id, true);
      }, durationMs);
      timers.set(id, handle);
    }
    return id;
  },
  dismissToast: (id, triggerExpire = true) => {
    const handle = timers.get(id);
    if (handle !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(handle);
      timers.delete(id);
    }
    const existing = get().toasts.find((t) => t.id === id);
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    if (triggerExpire && existing?.onExpire) {
      void existing.onExpire();
    }
  },
  triggerAction: (id) => {
    const handle = timers.get(id);
    if (handle !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(handle);
      timers.delete(id);
    }
    const existing = get().toasts.find((t) => t.id === id);
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    if (existing?.onAction) {
      void existing.onAction();
    }
  },
}));

export function showToast(
  toast: Omit<ToastItem, 'id' | 'durationMs'> & { durationMs?: number }
): string {
  return useToastStore.getState().showToast(toast);
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);
  const triggerAction = useToastStore((s) => s.triggerAction);

  useEffect(() => {
    const handleUnload = () => {
      for (const t of useToastStore.getState().toasts) {
        if (t.onExpire) void t.onExpire();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-[540px] pointer-events-none"
      aria-live="polite"
      role="status"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto animate-sheet-in flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-4 py-3 text-[var(--ink)] shadow-[0_6px_20px_rgba(28,27,25,0.12)]"
        >
          <p className="text-[1rem] font-medium m-0 flex-1 min-w-[180px]">{toast.message}</p>
          <div className="flex items-center gap-2 shrink-0">
            {toast.linkTo && toast.linkLabel ? (
              <Link
                to={toast.linkTo}
                onClick={() => dismissToast(toast.id, false)}
                className="min-h-[48px] inline-flex items-center px-3 rounded-[8px] font-semibold text-[var(--accent)] underline underline-offset-4"
              >
                {toast.linkLabel}
              </Link>
            ) : null}
            {toast.actionLabel ? (
              <button
                type="button"
                onClick={() => triggerAction(toast.id)}
                className="min-h-[48px] px-4 rounded-[8px] border border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] font-semibold cursor-pointer hover:bg-[var(--rule)]"
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => dismissToast(toast.id, true)}
              aria-label="Dismiss notification"
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X size={20} strokeWidth={1.75} />
              <span className="sr-only">Close</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
