import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Database, HelpCircle, Mic, Volume2 } from 'lucide-react';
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
    return <p className="p-6 text-[1rem] text-[var(--ink-muted)]">Loading settings…</p>;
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
    { id: 'normal', label: 'Normal', px: '18 px' },
    { id: 'large', label: 'Large', px: '20 px' },
    { id: 'xlarge', label: 'Extra large', px: '24 px' },
  ];

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-6 pb-8">
      <header className="border-b border-[var(--rule)] pb-3">
        <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
          Settings
        </h1>
      </header>

      {/* Unsaved-note reminder */}
      <div className="space-y-4 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
        <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
          Unsaved-note reminder
        </h2>

        <label className="flex min-h-[48px] items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="font-medium text-[1rem]">Remind me about unsaved notes</div>
            <div className="text-[0.89rem] text-[var(--ink-muted)]">
              On-screen amber banner is always on when reminders are enabled.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.reminder_enabled}
            onChange={(e) =>
              updateSettings.mutate({ reminder_enabled: e.target.checked })
            }
            className="h-6 w-6 accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)] pt-2">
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

        <div className="space-y-3 border-t border-[var(--rule)] pt-3">
          <label className="flex min-h-[48px] items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="font-medium text-[1rem]">Vibration</div>
              <div className="text-[0.89rem] text-[var(--ink-muted)]">
                {hasVibration
                  ? 'Vibrates on supported phones when an alert fires.'
                  : 'Not supported on this browser or device.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.vibration_enabled}
              onChange={(e) =>
                updateSettings.mutate({ vibration_enabled: e.target.checked })
              }
              className="h-6 w-6 accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-[48px] flex-1 items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-medium text-[1rem]">Soft chime sound</div>
                <div className="text-[0.89rem] text-[var(--ink-muted)]">
                  Plays a gentle two-note chime when an alert fires.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.sound_enabled}
                onChange={(e) =>
                  updateSettings.mutate({ sound_enabled: e.target.checked })
                }
                className="h-6 w-6 accent-[var(--accent)] cursor-pointer"
              />
            </label>
            <Button
              variant="secondary"
              icon={<Volume2 size={18} strokeWidth={1.75} />}
              onClick={() => void handleTestSound()}
            >
              Test sound
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[var(--rule)] pt-4">
          <Button
            variant="secondary"
            icon={<Bell size={18} strokeWidth={1.75} />}
            onClick={() => void requestNotifications()}
          >
            {notifPerm === 'granted'
              ? 'Notifications: Allowed'
              : notifPerm === 'denied'
                ? 'Notifications: Blocked'
                : notifPerm === 'unsupported'
                  ? 'Notifications: Unsupported'
                  : 'Allow notifications'}
          </Button>
          <Button variant="secondary" onClick={triggerTestAlert}>
            Send a test reminder
          </Button>
        </div>
      </div>

      {/* Text size */}
      <div className="space-y-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
        <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
          Text size
        </h2>
        <div
          role="group"
          aria-label="Text size"
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {textSizes.map((item) => {
            const active = settings.text_size === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateSettings.mutate({ text_size: item.id })}
                aria-pressed={active}
                className={`min-h-[56px] rounded-[8px] border px-4 py-2 text-left cursor-pointer ${
                  active
                    ? 'border-2 border-[var(--accent)] bg-[var(--paper)] font-semibold'
                    : 'border-[var(--rule)] bg-[var(--surface)]'
                }`}
              >
                <div className="text-[1rem] text-[var(--ink)]">{item.label}</div>
                <div className="text-[0.85rem] text-[var(--ink-muted)] tabular-nums">{item.px}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Groq Whisper & Reading Helpers */}
      <div className="space-y-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-2">
          <Mic size={20} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
            Groq Whisper &amp; reading helpers
          </h2>
        </div>
        <p className="m-0 text-[0.95rem] text-[var(--ink)]">
          {aiStatus.configured
            ? `In-app voice transcription is ready (${aiStatus.whisperModel}). Audio is sent to Groq only when you tap Speak note.`
            : 'In-app Groq voice transcription is not configured on this server.'}
        </p>
        {aiStatus.configured ? (
          <label className="flex min-h-[48px] items-center justify-between gap-4 border-t border-[var(--rule)] pt-3 cursor-pointer">
            <div>
              <div className="font-medium text-[1rem]">Enable note Q&amp;A &amp; palace suggestions</div>
              <div className="text-[0.89rem] text-[var(--ink-muted)]">
                Optional ({aiStatus.chatModel}). Sends only the notes you search or prompt you type to Groq.
              </div>
            </div>
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => {
                setAiOptedIn(e.target.checked);
                setAiEnabled(e.target.checked);
              }}
              className="h-6 w-6 accent-[var(--accent)] cursor-pointer"
            />
          </label>
        ) : null}
      </div>

      {/* Wispr Flow & Onboarding */}
      <div className="space-y-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-2">
          <HelpCircle size={22} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
            Wispr Flow setup
          </h2>
        </div>
        <p className="m-0 text-[1rem] text-[var(--ink)]">
          To save notes hands-free by saying &ldquo;press enter&rdquo; at the end of a sentence, open{' '}
          <strong>Wispr Flow Hub → Settings → Experimental</strong> and turn on{' '}
          <strong>&ldquo;Press enter&rdquo; voice command</strong>.
        </p>
        <p className="m-0 text-[0.95rem] text-[var(--ink-muted)]">
          Then try saying: &ldquo;Took my tablet. Tag medicine. Press enter.&rdquo;
        </p>
        <Link
          to="/onboarding"
          className="inline-flex min-h-[48px] items-center rounded-[8px] border border-[var(--ink)] bg-[var(--paper)] px-4 font-medium text-[var(--ink)] no-underline hover:bg-[var(--rule)]"
        >
          Open welcome guide
        </Link>
      </div>

      {/* Account & Privacy */}
      <div className="space-y-4 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
        <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
          Account &amp; privacy
        </h2>
        {dataAdapter.mode === 'local' ? (
          <p className="m-0 text-[0.95rem] text-[var(--ink-muted)]">
            Saved on this device only (IndexedDB local mode). Add Supabase credentials to sync between phone and laptop.
          </p>
        ) : user?.email ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-[1rem] text-[var(--ink)]">
              Signed in as <strong>{user.email}</strong>
            </p>
            <Button variant="secondary" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="m-0 text-[0.95rem] text-[var(--ink-muted)]">
              Saved on this device only. Add your email to keep your notes across devices.
            </p>
            <form onSubmit={handleUpgradeEmail} className="flex flex-wrap gap-2">
              <input
                type="email"
                value={upgradeEmail}
                onChange={(e) => setUpgradeEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                className="min-h-[48px] flex-1 min-w-[200px] rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
              />
              <Button type="submit" variant="secondary">
                Add email to keep your notes
              </Button>
            </form>
          </div>
        )}

        <p className="m-0 border-t border-[var(--rule)] pt-3 text-[0.9rem] text-[var(--ink-muted)]">
          Moneta has no third-party analytics or trackers. Speech is processed by Wispr Flow under its own privacy terms; Moneta only stores the text you save. Moneta is a memory-support tool, not a medical treatment.
        </p>
      </div>

      {isDemoBuild ? (
        <div className="space-y-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2">
            <Database size={20} strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
              Demo data
            </h2>
          </div>
          <p className="m-0 text-[0.95rem] text-[var(--ink-muted)]">
            Populate 21 days of sample notes, 5 tags, and the Home memory palace (today stays empty for live capture).
          </p>
          <Button variant="secondary" onClick={() => setConfirmDemoOpen(true)}>
            Load demo data
          </Button>
        </div>
      ) : null}

      <Sheet
        open={confirmDemoOpen}
        onClose={() => setConfirmDemoOpen(false)}
        title="Load demo data"
        maxWidthClass="max-w-[460px]"
      >
        <div className="space-y-4">
          <p className="m-0 text-[1rem] text-[var(--ink)]">
            Replace all notes on this account with demo data?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDemoOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={seeding}
              onClick={() => void handleLoadDemo()}
            >
              {seeding ? 'Loading…' : 'Replace with demo data'}
            </Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
