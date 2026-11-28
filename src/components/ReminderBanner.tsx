import { BellRing } from 'lucide-react';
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
        className={`sticky top-0 z-40 w-full border-b-2 border-[var(--alert-ink)] bg-[var(--alert-bg)] text-[var(--alert-ink)] px-4 py-3 ${
          isAlerting ? 'reminder-banner-pulse' : ''
        } ${!isOnCapture ? 'cursor-pointer' : ''}`}
      >
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BellRing size={24} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            <div>
              <p className="m-0 font-semibold text-[1.05rem]">You have an unsaved note</p>
              {!isOnCapture ? (
                <p className="m-0 text-[0.89rem] underline underline-offset-2">
                  Tap here to return to your note
                </p>
              ) : null}
            </div>
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onSaveNow}
              className="min-h-[48px] px-5 rounded-[8px] bg-[var(--alert-ink)] text-[var(--surface)] font-semibold cursor-pointer hover:opacity-90"
            >
              Save it
            </button>
            <button
              type="button"
              onClick={() => {
                onKeepEditing();
                if (!isOnCapture) navigate('/');
              }}
              className="min-h-[48px] px-5 rounded-[8px] border border-[var(--alert-ink)] bg-[var(--surface)] text-[var(--alert-ink)] font-semibold cursor-pointer hover:opacity-90"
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
        className="w-full border-b border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] px-4 py-2.5"
      >
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-[0.95rem] font-medium">{restoredMessage}</p>
          {onDismissRestored ? (
            <button
              type="button"
              onClick={onDismissRestored}
              className="min-h-[48px] px-4 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] font-medium cursor-pointer hover:border-[var(--ink)]"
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
