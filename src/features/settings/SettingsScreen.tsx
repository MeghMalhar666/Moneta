import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  Database,
  HelpCircle,
  Mic,
  ShieldCheck,
  Type,
  Volume2,
} from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { showToast } from '../../components/Toast';
import { getAiStatus, isAiOptedIn, setAiOptedIn, type AiStatus } from '../../lib/ai';
import { dataAdapter } from '../../lib/data';
import { buildDemoSeed } from '../../lib/demoData';
import { playSoftChime, unlockAudio } from '../../lib/notify';
import { entryKeys } from '../../lib/queries/entries';
import { palaceKeys } from '../../lib/queries/palaces';
import { useSettings, useUpdateSettings } from '../../lib/queries/settings';
import { tagKeys } from '../../lib/queries/tags';
import { isDemoBuild } from '../../lib/supabase';
import type { TextSize } from '../../types/moneta';
import { useAuth } from '../../app/AuthGate';
import { triggerTestAlert } from '../capture/useReminder';

export function SettingsScreen() {
  const queryClient = useQueryClient();
  const { user, signOut } = useAuth();
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();

  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatus>({
    configured: false,
    whisperModel: '',
    chatModel: '',
  });
  const [aiEnabled, setAiEnabled] = useState(() => isAiOptedIn());

  useEffect(() => {
    void getAiStatus().then(setAiStatus);
  }, []);

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-48 text-[var(--ink-muted)]">
        Loading preferences…
      </div>
    );
  }

  const hasVibration = typeof navigator !== 'undefined' && 'vibrate' in navigator;

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await Notification.requestPermission();
    setNotifPerm(res);
    showToast({
      message:
        res === 'granted'
          ? 'Notifications enabled'
          : 'Notifications are off in your browser settings',
    });
  };

  const handleTestSound = async () => {
    unlockAudio();
    const ok = await playSoftChime();
    showToast({ message: ok ? 'Played reminder chime' : 'Sound is unavailable on this browser' });
  };

  const handleUpgradeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = upgradeEmail.trim();
    if (!trimmed) return;
    const res = await dataAdapter.upgradeEmail(trimmed);
    if (res.error) {
      showToast({ message: res.error });
    } else {
      showToast({ message: 'Check your email to finish linking your account' });
      setUpgradeEmail('');
    }
  };

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      const seed = buildDemoSeed();
      await dataAdapter.replaceAllWithDemoData(seed);
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
      await queryClient.invalidateQueries({ queryKey: tagKeys.all });
      await queryClient.invalidateQueries({ queryKey: palaceKeys.all });
      setConfirmDemoOpen(false);
      showToast({
        message: 'Demo notes and Home palace loaded',
        linkTo: '/day',
        linkLabel: 'Open Day log',
      });
    } finally {
      setSeeding(false);
    }
  };

  const textSizes: Array<{ id: TextSize; label: string; px: string }> = [
    { id: 'normal', label: 'Normal', px: '17 px' },
    { id: 'large', label: 'Large', px: '19 px' },
    { id: 'xlarge', label: 'Extra large', px: '22 px' },
  ];

  return (
    <section className="mx-auto w-full max-w-[760px] space-y-6">
      <header className="space-y-1 border-b border-[var(--rule)] pb-4">
        <h1 className="font-serif-display m-0 text-[1.85rem] sm:text-[2.1rem] font-semibold text-[var(--ink)] tracking-tight">
          Settings
        </h1>
        <p className="text-[0.92rem] text-[var(--ink-secondary)] m-0">
          Personalize reminders, typography, voice capture, and data.
        </p>
      </header>

      {/* 1. Unsaved-note Reminders */}
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--accent)] border border-[var(--rule)]">
            <Bell size={15} strokeWidth={2} />
          </span>
          <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
            Unsaved-note reminders
          </h2>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
          <div>
            <div className="font-medium text-[0.95rem] text-[var(--ink)]">Remind me about unsaved notes</div>
            <div className="text-[0.82rem] text-[var(--ink-muted)]">
              Displays a gentle amber banner across screens when notes remain uncommitted.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.reminder_enabled}
            onChange={(e) =>
              updateSettings.mutate({ reminder_enabled: e.target.checked })
            }
            className="h-5 w-5 accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <div className="divide-y divide-[var(--rule)]/60 border-t border-[var(--rule)]/70 pt-1">
          <Stepper
            label="Delay before first alert"
            value={settings.reminder_delay_seconds}
            min={20}
            max={300}
            step={10}
            unit="s"
            onChange={(v) => updateSettings.mutate({ reminder_delay_seconds: v })}
          />
          <Stepper
            label="Repeat interval"
            value={settings.reminder_interval_seconds}
            min={15}
            max={300}
            step={5}
            unit="s"
            onChange={(v) => updateSettings.mutate({ reminder_interval_seconds: v })}
          />
          <Stepper
            label="Maximum repeats"
            value={settings.reminder_max_repeats}
            min={1}
            max={10}
            step={1}
            onChange={(v) => updateSettings.mutate({ reminder_max_repeats: v })}
          />
        </div>

        <div className="space-y-3 border-t border-[var(--rule)]/70 pt-3">
          <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
            <div>
              <div className="font-medium text-[0.95rem] text-[var(--ink)]">Vibration alert</div>
              <div className="text-[0.82rem] text-[var(--ink-muted)]">
                {hasVibration
                  ? 'Vibrate on supported smartphones when an alert triggers.'
                  : 'Vibration is not supported on this browser or desktop.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.vibration_enabled}
              onChange={(e) =>
                updateSettings.mutate({ vibration_enabled: e.target.checked })
              }
              className="h-5 w-5 accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <label className="flex flex-1 items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-medium text-[0.95rem] text-[var(--ink)]">Soft chime sound</div>
                <div className="text-[0.82rem] text-[var(--ink-muted)]">
                  Plays a calming two-note chord when an alert triggers.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.sound_enabled}
                onChange={(e) =>
                  updateSettings.mutate({ sound_enabled: e.target.checked })
                }
                className="h-5 w-5 accent-[var(--accent)] cursor-pointer mr-3"
              />
            </label>
            <Button
              variant="secondary"
              size="sm"
              icon={<Volume2 size={15} />}
              onClick={() => void handleTestSound()}
            >
              Test chime
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-t border-[var(--rule)]/70 pt-4">
          <Button
            variant="secondary"
            size="sm"
            icon={<Bell size={15} />}
            onClick={() => void requestNotifications()}
          >
            {notifPerm === 'granted'
              ? 'Notifications: Allowed'
              : notifPerm === 'denied'
                ? 'Notifications: Blocked'
                : notifPerm === 'unsupported'
                  ? 'Notifications: Unsupported'
                  : 'Allow system notifications'}
          </Button>
          <Button variant="secondary" size="sm" onClick={triggerTestAlert}>
            Send a test reminder
          </Button>
        </div>
      </div>

      {/* 2. Typography & Text Size */}
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--accent)] border border-[var(--rule)]">
            <Type size={15} strokeWidth={2} />
          </span>
          <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
            Typography size
          </h2>
        </div>
        <p className="text-[0.85rem] text-[var(--ink-muted)] m-0">
          Choose a comfortable reading scale for journal entries and notes.
        </p>
        <div
          role="group"
          aria-label="Text size"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1"
        >
          {textSizes.map((item) => {
            const active = settings.text_size === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateSettings.mutate({ text_size: item.id })}
                aria-pressed={active}
                className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-bg)]/40 shadow-xs ring-1 ring-[var(--accent)]'
                    : 'border-[var(--rule)] bg-[var(--paper)] hover:border-[var(--rule-dark)]'
                }`}
              >
                <div className="font-semibold text-[0.95rem] text-[var(--ink)]">{item.label}</div>
                <div className="text-[0.78rem] text-[var(--ink-muted)] tabular-nums mt-0.5">{item.px}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Whisper & AI Assist */}
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--accent)] border border-[var(--rule)]">
            <Mic size={15} strokeWidth={2} />
          </span>
          <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
            Voice transcription &amp; helpers
          </h2>
        </div>
        <p className="m-0 text-[0.88rem] text-[var(--ink-secondary)] leading-relaxed">
          {aiStatus.configured
            ? `In-app voice transcription is ready via Groq (${aiStatus.whisperModel}). Audio is processed strictly when you tap Speak note.`
            : 'In-app Groq voice transcription is not configured on this server.'}
        </p>
        {aiStatus.configured ? (
          <label className="flex items-center justify-between gap-4 border-t border-[var(--rule)]/70 pt-3 cursor-pointer">
            <div>
              <div className="font-medium text-[0.92rem] text-[var(--ink)]">
                Note Q&amp;A &amp; palace suggestions
              </div>
              <div className="text-[0.8rem] text-[var(--ink-muted)]">
                Sends only the query or place prompt you type to Groq ({aiStatus.chatModel}).
              </div>
            </div>
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => {
                setAiOptedIn(e.target.checked);
                setAiEnabled(e.target.checked);
              }}
              className="h-5 w-5 accent-[var(--accent)] cursor-pointer"
            />
          </label>
        ) : null}
      </div>

      {/* 4. Wispr Flow Setup */}
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--accent)] border border-[var(--rule)]">
            <HelpCircle size={15} strokeWidth={2} />
          </span>
          <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
            Wispr Flow hands-free setup
          </h2>
        </div>
        <p className="m-0 text-[0.88rem] text-[var(--ink-secondary)] leading-relaxed">
          To save notes hands-free by speaking &ldquo;press enter&rdquo;, open{' '}
          <strong>Wispr Flow Hub → Settings → Experimental</strong> and enable{' '}
          <strong>&ldquo;Press enter&rdquo; voice command</strong>.
        </p>
        <div className="pt-1">
          <Link
            to="/onboarding"
            className="inline-flex items-center gap-2 rounded-md border border-[var(--rule)] bg-[var(--paper)] px-3.5 py-2 text-[0.88rem] font-medium text-[var(--ink)] no-underline hover:border-[var(--ink)] transition-colors shadow-2xs"
          >
            <BookOpen size={15} />
            <span>Open welcome walkthrough</span>
          </Link>
        </div>
      </div>

      {/* 5. Account & Privacy */}
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--moss)] border border-[var(--rule)]">
            <ShieldCheck size={16} strokeWidth={2} />
          </span>
          <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
            Account &amp; storage
          </h2>
        </div>

        {dataAdapter.mode === 'local' ? (
          <p className="m-0 text-[0.88rem] text-[var(--ink-muted)]">
            Saved on this device only (IndexedDB local mode). Add Supabase credentials in your environment to sync across devices.
          </p>
        ) : user?.email ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-[0.92rem] text-[var(--ink)]">
              Signed in as <strong>{user.email}</strong>
            </p>
            <Button variant="secondary" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="m-0 text-[0.88rem] text-[var(--ink-muted)]">
              Saved on this device only. Add your email to keep your notes synchronized across devices.
            </p>
            <form onSubmit={handleUpgradeEmail} className="flex flex-wrap gap-2">
              <input
                type="email"
                value={upgradeEmail}
                onChange={(e) => setUpgradeEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                className="h-9 flex-1 min-w-[200px] rounded-md border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.9rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
              />
              <Button type="submit" variant="secondary" size="sm">
                Add email
              </Button>
            </form>
          </div>
        )}

        <p className="m-0 border-t border-[var(--rule)]/60 pt-3 text-[0.8rem] text-[var(--ink-muted)] leading-relaxed">
          Moneta has zero third-party analytics or advertising trackers. Speech is processed by Wispr Flow under its own terms; Moneta stores only the notes you commit. Moneta is a memory companion, not a clinical treatment.
        </p>
      </div>

      {/* 6. Demo Data */}
      {isDemoBuild ? (
        <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--paper)] text-[var(--accent)] border border-[var(--rule)]">
              <Database size={15} strokeWidth={2} />
            </span>
            <h2 className="font-serif-display m-0 text-[1.25rem] font-semibold text-[var(--ink)]">
              Demo data
            </h2>
          </div>
          <p className="m-0 text-[0.88rem] text-[var(--ink-muted)]">
            Populate 21 days of sample journal entries, 5 ink labels, and the Home memory palace for testing.
          </p>
          <div className="pt-1">
            <Button variant="secondary" size="sm" onClick={() => setConfirmDemoOpen(true)}>
              Load demo data
            </Button>
          </div>
        </div>
      ) : null}

      {/* Confirm Demo Dialog */}
      <Sheet
        open={confirmDemoOpen}
        onClose={() => setConfirmDemoOpen(false)}
        title="Load demo data"
        maxWidthClass="max-w-[440px]"
      >
        <div className="space-y-4">
          <p className="m-0 text-[0.92rem] text-[var(--ink)] leading-relaxed">
            Replace existing notes on this profile with sample journal entries and the Home palace?
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--rule)]">
            <Button variant="ghost" size="sm" onClick={() => setConfirmDemoOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={seeding}
              onClick={() => void handleLoadDemo()}
            >
              {seeding ? 'Loading…' : 'Load demo data'}
            </Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
