import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, CalendarDays, CloudUpload, MapPin, PenLine, Settings as SettingsIcon, Tag as TagIcon } from 'lucide-react';
import { ReminderBanner } from '../components/ReminderBanner';
import { ToastContainer } from '../components/Toast';
import { formatTime, localDate } from '../lib/dates';
import { flushOutbox, useOutboxStore } from '../lib/outbox';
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

  const outboxItems = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);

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
    { to: `/day/${todayStr}`, label: 'Day', icon: CalendarDays, end: false, matchPrefix: '/day' },
    { to: '/tags', label: 'Tags', icon: TagIcon, end: false, matchPrefix: '/tags' },
    { to: '/palaces', label: 'Palaces', icon: MapPin, end: false, matchPrefix: '/palaces' },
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

      <div className="flex flex-1 min-h-0">
        {/* Desktop left rail (>= 1024 px) */}
        <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--rule)] lg:bg-[var(--surface)] lg:p-4">
          <Link
            to="/"
            className="mb-6 flex items-center gap-2.5 px-2 py-2 text-[var(--ink)] no-underline"
          >
            <BookOpen size={24} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
            <span className="font-serif-display text-[1.45rem] font-semibold tracking-tight">
              Moneta
            </span>
          </Link>

          <nav aria-label="Primary" className="flex-1 space-y-1.5">
            {navItems.map((item) => {
              const active = isActivePath(item);
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={`relative flex min-h-[48px] items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-[1rem] no-underline transition-colors ${
                    active
                      ? 'bg-[var(--paper)] font-bold text-[var(--ink)] border-l-4 border-[var(--accent)]'
                      : 'text-[var(--ink)] hover:bg-[var(--paper)]/70'
                  }`}
                >
                  <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.hasUnsavedDot ? (
                    <span
                      className="ml-auto inline-flex items-center gap-1 rounded-[4px] bg-[var(--alert-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--alert-ink)]"
                      title="1 unsaved note"
                    >
                      1 unsaved
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t border-[var(--rule)] pt-3">
            <NavLink
              to="/settings"
              className={`flex min-h-[48px] items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-[1rem] no-underline ${
                location.pathname === '/settings'
                  ? 'bg-[var(--paper)] font-bold text-[var(--ink)] border-l-4 border-[var(--accent)]'
                  : 'text-[var(--ink)] hover:bg-[var(--paper)]/70'
              }`}
            >
              <SettingsIcon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span>Settings</span>
            </NavLink>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex flex-1 min-w-0 flex-col">
          <header
            className={`flex items-center justify-between gap-3 border-b border-[var(--rule)] bg-[var(--surface)] px-4 py-2.5 lg:bg-[var(--paper)] ${
              outboxItems.length === 0 ? 'lg:hidden' : ''
            }`}
          >
            <Link
              to="/"
              className="flex items-center gap-2 text-[var(--ink)] no-underline lg:hidden"
            >
              <BookOpen size={22} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
              <span className="font-serif-display text-[1.333rem] font-semibold">Moneta</span>
            </Link>

            <div className="hidden lg:block" />

            <div className="flex items-center gap-2">
              {outboxItems.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void flushOutbox()}
                  className="min-h-[48px] inline-flex items-center gap-2 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-3 text-[0.89rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
                >
                  <CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span className="tabular-nums">
                    {isFlushing
                      ? 'Syncing…'
                      : `${outboxItems.length} ${outboxItems.length === 1 ? 'note' : 'notes'} waiting to sync`}
                  </span>
                </button>
              ) : null}

              <Link
                to="/settings"
                className="lg:hidden min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.95rem] font-medium text-[var(--ink)] no-underline hover:border-[var(--ink)]"
              >
                <SettingsIcon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>Settings</span>
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-6 lg:pb-8">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile bottom navigation (< 1024 px) */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-[var(--rule)] bg-[var(--surface)] lg:hidden"
      >
        {navItems.map((item) => {
          const active = isActivePath(item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[0.82rem] no-underline ${
                active
                  ? 'font-bold text-[var(--ink)] border-b-[3px] border-[var(--accent)]'
                  : 'font-medium text-[var(--ink-muted)]'
              }`}
            >
              <div className="relative">
                <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                {item.hasUnsavedDot ? (
                  <span
                    className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[var(--accent)]"
                    aria-label="1 unsaved note"
                  />
                ) : null}
              </div>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <ToastContainer />
    </div>
  );
}
