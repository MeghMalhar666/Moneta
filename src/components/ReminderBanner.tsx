import { BellRing, Check } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

interface ReminderBannerProps {
  visible: boolean;
  isAlerting: boolean;
  restoredMessage?: string | null;
  onSaveNow: () => void;
  onKeepEditing: () => void;
  onDismissRestored?: () => void;
}

export function ReminderBanner({
  visible,
  isAlerting,
  restoredMessage,
  onSaveNow,
  onKeepEditing,
  onDismissRestored,
}: ReminderBannerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isOnCapture = location.pathname === '/';

  if (visible) {
    const handleBannerSurfaceClick = () => {
      if (!isOnCapture) {
        navigate('/');
      }
    };

    return (
      <div
        role="status"
        aria-live={isAlerting ? 'assertive' : 'polite'}
        onClick={handleBannerSurfaceClick}
        className={`sticky top-0 z-40 w-full border-b border-[var(--rule-dark)] bg-[var(--yellow)] text-[var(--alert-ink)] px-4 py-3 shadow-sm ${
          isAlerting ? 'reminder-banner-pulse' : ''
        } ${!isOnCapture ? 'cursor-pointer' : ''}`}
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10 shrink-0">
              <BellRing size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 font-semibold text-[0.98rem] leading-tight">You have an unsaved note</p>
              {!isOnCapture ? (
                <p className="m-0 text-[0.84rem] opacity-90 underline underline-offset-2">
                  Click here to return to your note
                </p>
              ) : (
                <p className="m-0 text-[0.82rem] opacity-90">
                  Say &ldquo;press enter&rdquo; or click Save note below
                </p>
              )}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onSaveNow}
              className="min-h-[40px] px-4 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-[0.9rem] cursor-pointer shadow-xs hover:bg-[var(--accent-hover)] transition-all"
            >
              Save it
            </button>
            <button
              type="button"
              onClick={() => {
                onKeepEditing();
                if (!isOnCapture) navigate('/');
              }}
              className="min-h-[40px] px-4 rounded-md border border-[var(--alert-ink)]/30 bg-transparent text-[var(--alert-ink)] font-medium text-[0.9rem] cursor-pointer hover:bg-black/10 transition-all"
            >
              Keep editing
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (restoredMessage) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full border-b border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] px-4 py-2.5 transition-colors"
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Check size={16} className="text-[var(--moss)] shrink-0" />
            <p className="m-0 text-[0.9rem] font-medium text-[var(--ink-secondary)]">{restoredMessage}</p>
          </div>
          {onDismissRestored ? (
            <button
              type="button"
              onClick={onDismissRestored}
              className="min-h-[36px] px-3 rounded-md border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] text-[0.85rem] font-medium cursor-pointer hover:border-[var(--ink)] transition-colors"
            >
              Got it
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return null;
}
