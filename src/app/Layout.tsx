import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Compass,
  Feather,
  PenLine,
  Settings,
  Tag,
} from 'lucide-react';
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
    { to: '/', label: 'Capture', icon: PenLine, end: true, hasUnsavedDot: hasDraft && (isStale || showUnsavedBanner) },
    { to: `/day/${todayStr}`, label: 'Day', icon: Calendar, end: false, matchPrefix: '/day' },
    { to: '/tags', label: 'Tags', icon: Tag, end: false, matchPrefix: '/tags' },
    { to: '/palaces', label: 'Palaces', icon: Compass, end: false, matchPrefix: '/palaces' },
    { to: '/settings', label: 'Settings', icon: Settings, end: false, matchPrefix: '/settings' },
  ];

  const isActivePath = (item: (typeof navItems)[number]) => {
    if (item.end) return location.pathname === '/';
    if (item.matchPrefix) return location.pathname.startsWith(item.matchPrefix);
    return location.pathname === item.to;
  };

  const isPalaceCanvas = location.pathname.startsWith('/palaces/') && location.pathname !== '/palaces';

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--paper)] text-[var(--ink)] antialiased selection:bg-[var(--accent-bg)] selection:text-[var(--accent)]">
      <ReminderBanner
        visible={showUnsavedBanner}
        isAlerting={isAlerting}
        restoredMessage={restoredMessage}
        onSaveNow={() => void handleSaveFromBanner()}
        onKeepEditing={keepEditing}
        onDismissRestored={dismissRestoredBanner}
      />

      {/* Desktop Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--rule)] bg-[var(--paper)]/95 backdrop-blur-sm transition-colors">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-serif-display text-[1.45rem] font-semibold tracking-tight text-[var(--ink)] no-underline hover:text-[var(--ink-secondary)] transition-colors group"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs transition-transform group-hover:scale-105">
                <Feather size={15} strokeWidth={2.2} />
              </span>
              <span>Moneta</span>
            </Link>

            <nav aria-label="Desktop primary" className="hidden lg:flex items-center space-x-1">
              {navItems.map((item) => {
                const active = isActivePath(item);
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-[0.92rem] font-medium no-underline transition-all duration-150 ${
                      active
                        ? 'text-[var(--accent-ink)] bg-[var(--accent)] font-semibold shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <Icon size={16} strokeWidth={active ? 2 : 1.75} className="shrink-0" />
                    <span>{item.label}</span>
                    {item.hasUnsavedDot ? (
                      <span
                        className="ml-0.5 inline-flex items-center rounded-full bg-[var(--yellow)] px-1.5 py-0.2 text-[0.7rem] font-semibold text-[var(--yellow-ink)]"
                        title="Unsaved note in progress"
                      >
                        1 unsaved
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/search"
              aria-label="Search notes"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--rule)] bg-[var(--surface)] text-[0.88rem] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--ink)] transition-colors no-underline"
            >
              <span>Search notes…</span>
              <kbd className="text-[0.75rem] px-1.5 py-0.5 rounded bg-[var(--paper-darker)] text-[var(--ink-secondary)] font-mono">
                /
              </kbd>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        <div
          className={
            isPalaceCanvas
              ? 'w-full max-w-[1400px] mx-auto px-3 sm:px-6 pt-3 pb-20 lg:pb-4'
              : 'max-w-[860px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-9 pb-24 lg:pb-12'
          }
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation (≤1024px) */}
      <nav
        aria-label="Mobile primary"
        className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-[var(--rule)] bg-[var(--surface)]/98 backdrop-blur-md px-1 py-1 lg:hidden shadow-xs"
      >
        {navItems.map((item) => {
          const active = isActivePath(item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              className={`relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 py-1 rounded-md text-[0.78rem] no-underline transition-colors ${
                active
                  ? 'font-semibold text-[var(--accent-ink)] bg-[var(--accent)] shadow-2xs'
                  : 'font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <div className="relative">
                <Icon size={18} strokeWidth={active ? 2.2 : 1.75} />
                {item.hasUnsavedDot ? (
                  <span
                    className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[var(--yellow)] ring-2 ring-[var(--surface)]"
                    aria-label="1 unsaved note"
                  />
                ) : null}
              </div>
              <span className="truncate max-w-[56px] text-center">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <ToastContainer />
    </div>
  );
}
