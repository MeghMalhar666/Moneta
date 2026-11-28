import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Check } from 'lucide-react';
import { Button } from '../components/Button';
import { showToast } from '../components/Toast';
import { dataAdapter } from '../lib/data';
import { buildDemoSeed } from '../lib/demoData';
import { entryKeys } from '../lib/queries/entries';
import { palaceKeys } from '../lib/queries/palaces';
import { useUpdateSettings } from '../lib/queries/settings';
import { tagKeys } from '../lib/queries/tags';

export function Onboarding() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const updateSettings = useUpdateSettings();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [practiceText, setPracticeText] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const finish = async () => {
    await updateSettings.mutateAsync({ onboarding_done: true });
    navigate('/', { replace: true });
  };

  const finishWithSampleData = async () => {
    setSeeding(true);
    try {
      await dataAdapter.replaceAllWithDemoData(buildDemoSeed());
      await updateSettings.mutateAsync({ onboarding_done: true });
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
      await queryClient.invalidateQueries({ queryKey: tagKeys.all });
      await queryClient.invalidateQueries({ queryKey: palaceKeys.all });
      showToast({ message: 'Loaded 40 sample notes, 5 tags, and Home palace' });
      navigate('/', { replace: true });
    } finally {
      setSeeding(false);
    }
  };

  const requestNotifs = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await Notification.requestPermission();
    setNotifStatus(res);
    showToast({
      message: res === 'granted' ? 'Notifications allowed' : 'You can enable notifications later in Settings',
    });
  };

  return (
    <section className="mx-auto w-full max-w-[600px] space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[0.9rem] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)] tabular-nums">
          Step {step} of 3
        </span>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void finishWithSampleData()}
            className="min-h-[48px] px-3 text-[0.95rem] font-medium text-[var(--accent)] underline underline-offset-4 cursor-pointer hover:opacity-80 disabled:opacity-50"
          >
            {seeding ? 'Loading sample data…' : 'Start with sample data'}
          </button>
          <button
            type="button"
            onClick={() => void finish()}
            className="min-h-[48px] px-3 text-[0.95rem] font-medium text-[var(--ink-muted)] underline underline-offset-4 cursor-pointer hover:text-[var(--ink)]"
          >
            Skip to capture
          </button>
        </div>
      </div>

      <div className="rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] p-6 space-y-5">
        {step === 1 ? (
          <>
            <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
              Speak a note, Moneta keeps it.
            </h1>
            <ul className="m-0 list-none space-y-3 p-0 text-[1.05rem] text-[var(--ink)]">
              <li className="border-l-4 border-[var(--accent)] pl-3">
                <strong>Daily log:</strong> Every spoken note is saved with its time so you can check any day later.
              </li>
              <li className="border-l-4 border-[var(--moss)] pl-3">
                <strong>Tags:</strong> Group notes by topic, or say &ldquo;Tag medicine&rdquo; at the end of a note.
              </li>
              <li className="border-l-4 border-[var(--ink)] pl-3">
                <strong>Memory palaces:</strong> Place important notes inside rooms you know well.
              </li>
            </ul>
            <div className="pt-2">
              <Button variant="primary" size="lg" className="w-full" onClick={() => setStep(2)}>
                Next
              </Button>
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
              Try Wispr Flow
            </h1>
            <p className="m-0 text-[1rem] text-[var(--ink)]">
              Wispr Flow is set up separately on your device. Click in the practice box below and say{' '}
              <strong>&ldquo;Hello Moneta&rdquo;</strong>.
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={practiceText}
                onChange={(e) => setPracticeText(e.target.value)}
                autoFocus
                placeholder="Click here and say 'Hello Moneta'"
                aria-label="Practice Wispr Flow box"
                className="min-h-[56px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-4 text-[1.05rem] text-[var(--ink)]"
              />
              {practiceText.trim().length > 0 ? (
                <p className="m-0 inline-flex items-center gap-2 font-semibold text-[var(--moss)]">
                  <Check size={20} strokeWidth={2.25} aria-hidden="true" />
                  <span>Text arrived. That works just like Capture.</span>
                </p>
              ) : null}
            </div>
            <div className="rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-3.5 text-[0.95rem] text-[var(--ink)]">
              <strong>Hands-free saving:</strong> In Wispr Flow Hub, open{' '}
              <strong>Settings → Experimental</strong> and turn on{' '}
              <strong>&ldquo;Press enter&rdquo;</strong>. Then saying &ldquo;Press enter&rdquo; at the end saves your note automatically.
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="primary" size="lg" className="flex-1" onClick={() => setStep(3)}>
                Next
              </Button>
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
              Reminders and privacy
            </h1>
            <p className="m-0 text-[1rem] text-[var(--ink)]">
              If you start a note and get distracted before saving, Moneta keeps every word on your device and reminds you gently.
            </p>
            <div className="space-y-2">
              <Button
                variant="secondary"
                icon={<Bell size={20} strokeWidth={1.75} />}
                onClick={() => void requestNotifs()}
                disabled={notifStatus === 'granted' || notifStatus === 'unsupported'}
              >
                {notifStatus === 'granted'
                  ? 'Notifications allowed'
                  : notifStatus === 'unsupported'
                    ? 'Notifications not supported here'
                    : 'Allow notifications'}
              </Button>
            </div>
            <div className="space-y-2 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-3.5 text-[0.95rem] text-[var(--ink)]">
              <p className="m-0">
                Your notes stay private to your account. Moneta uses no third-party analytics or trackers. Wispr Flow processes your speech under its own privacy terms and sends only text to Moneta.
              </p>
              <p className="m-0 font-semibold">
                If you record what other people say, ask them first.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={() => void finish()}
              >
                You&apos;re set!
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
