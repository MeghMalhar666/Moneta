import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ReminderBanner } from '../components/ReminderBanner';
import { ToastContainer } from '../components/Toast';
import { formatTime, localDate } from '../lib/dates';
import { useSettings } from '../lib/queries/settings';
import { useTags } from '../lib/queries/tags';
import { saveCurrentDraft } from '../features/capture/saveEntry';
import { useDraftStore } from '../features/capture/useDraft';
import { useReminder, useReminderStore } from '../features/capture/useReminder';

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const { data: settings } = useSettings();
  const { data: tags = [] } = useTags();
  const draft = useDraftStore((s) => s.draft);
  const restoredFromTime = useDraftStore((s) => s.restoredFromTime);
  const dismissRestoredBanner = useDraftStore((s) => s.dismissRestoredBanner);
  const { state: reminderState, keepEditing } = useReminder(settings);
  const isTestAlert = useReminderStore((s) => s.isTestAlert);


  const onboardingChecked = useRef(false);
  useEffect(() => {
    if (!settings || onboardingChecked.current) return;
    onboardingChecked.current = true;
    if (!settings.onboarding_done && location.pathname === '/') {
      const hasDraft = draft.text.length > 0 || draft.photos.length > 0;
      if (!hasDraft && import.meta.env.VITE_SKIP_ONBOARDING !== '1') {
        navigate('/onboarding', { replace: true });
      }
    }
  }, [settings, location.pathname, draft.text.length, draft.photos.length, navigate]);

  const hasDraft = draft.text.length > 0 || draft.photos.length > 0;
  const isAlerting = reminderState.status === 'Alerting';
  const showUnsavedBanner = isAlerting && (hasDraft || isTestAlert);
  const isStale = reminderState.status === 'Stale' && hasDraft;

  const restoredMessage =
    !showUnsavedBanner && restoredFromTime && hasDraft
      ? `Restored your unsaved note from ${formatTime(restoredFromTime)}`
      : null;

  const handleSaveFromBanner = async () => {
    if (isTestAlert && !hasDraft) {
      useReminderStore.getState().clearTestAlert();
      return;
    }
    const captureEl = document.querySelector<HTMLTextAreaElement>('textarea[data-capture-box="true"]');
    await saveCurrentDraft({
      rawTextFromRef: captureEl ? captureEl.value : undefined,
      queryClient,
      existingTags: tags,
      onAfterSave: () => {
        if (captureEl) captureEl.focus({ preventScroll: true });
      },
    });
  };

  const todayStr = localDate(new Date());
  const navItems = [
    { to: '/', label: 'Capture', end: true, hasUnsavedDot: hasDraft && (isStale || showUnsavedBanner) },
    { to: `/day/${todayStr}`, label: 'Day', end: false, matchPrefix: '/day' },
    { to: '/tags', label: 'Tags', end: false, matchPrefix: '/tags' },
    { to: '/palaces', label: 'Palaces', end: false, matchPrefix: '/palaces' },
    { to: '/settings', label: 'Settings', end: false, matchPrefix: '/settings' },
  ];

  const isActivePath = (item: (typeof navItems)[number]) => {
    if (item.end) return location.pathname === '/';
    if (item.matchPrefix) return location.pathname.startsWith(item.matchPrefix);
    return location.pathname === item.to;
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <ReminderBanner
        visible={showUnsavedBanner}
        isAlerting={isAlerting}
        restoredMessage={restoredMessage}
        onSaveNow={() => void handleSaveFromBanner()}
        onKeepEditing={keepEditing}
        onDismissRestored={dismissRestoredBanner}
      />

      {/* Desktop header */}
      <header className="border-b border-[var(--rule)] bg-[var(--paper)]">
        <div className="max-w-[880px] mx-auto px-6 flex items-center gap-6">
          <Link to="/" className="font-serif-display text-[1.45rem] font-semibold no-underline">
            Moneta
          </Link>
          <nav className="flex space-x-6">
            {navItems.map((item) => {
              const active = isActivePath(item);
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={`no-underline pb-1 ${active ? 'font-bold text-[var(--accent)] border-b-2 border-[var(--accent)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'}`}
                >
                  <span>{item.label}</span>
                  {item.hasUnsavedDot ? (
                    <span
                      className="ml-1 inline-flex items-center gap-1 bg-[var(--alert-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--alert-ink)]"
                      title="1 unsaved note"
                    >
                      1 unsaved
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main content wrapper */}
      <main className="flex-1">
        <div className="max-w-[880px] mx-auto px-6 pt-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom navigation (≤1024px) */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-[var(--rule)] bg-[var(--surface)] lg:hidden"
      >
        {navItems.map((item) => {
          const active = isActivePath(item);
          return (
            <NavLink
              key={item.label}
              to={item.to}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[0.82rem] no-underline ${
                active
                  ? 'font-bold text-[var(--accent)] border-b-2 border-[var(--accent)]'
                  : 'font-medium text-[var(--ink-muted)]'
              }`}
            >
              <span>{item.label}</span>
              {item.hasUnsavedDot ? (
                <span
                  className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[var(--accent)]"
                  aria-label="1 unsaved note"
                />
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      <ToastContainer />
    </div>
  );
}
