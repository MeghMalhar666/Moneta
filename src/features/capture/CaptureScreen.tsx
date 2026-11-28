import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toast';
import { formatCaptureDate, formatTime } from '../../lib/dates';
import { uuid } from '../../lib/ids';
import { compressPhoto } from '../../lib/images';
import { useTags } from '../../lib/queries/tags';
import { CaptureBox } from './CaptureBox';
import { FallbackMic } from './FallbackMic';
import { PhotoStrip } from './PhotoStrip';
import { saveCurrentDraft } from './saveEntry';
import { TagChips } from './TagChips';
import { useDraftStore } from './useDraft';
import { useReminderStore } from './useReminder';
import { WhisperMic } from './WhisperMic';

export function CaptureScreen() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const showFallbackMic = searchParams.get('fallback') === '1';

  const draft = useDraftStore((s) => s.draft);
  const setText = useDraftStore((s) => s.setText);
  const addPhotos = useDraftStore((s) => s.addPhotos);
  const removePhoto = useDraftStore((s) => s.removePhoto);
  const toggleTag = useDraftStore((s) => s.toggleTag);
  const restoreSnapshot = useDraftStore((s) => s.restoreSnapshot);
  const clearDraft = useDraftStore((s) => s.clearDraft);

  const reminderStatus = useReminderStore((s) => s.state.status);
  const { data: tags = [] } = useTags();

  const [now, setNow] = useState(() => new Date());
  const [shake, setShake] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const refocusBox = () => {
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
  };

  const handleSave = async () => {
    const result = await saveCurrentDraft({
      rawTextFromRef: textareaRef.current?.value,
      queryClient,
      existingTags: tags,
      onAfterSave: refocusBox,
    });
    if (result.status === 'empty') {
      setShake(true);
      window.setTimeout(() => setShake(false), 220);
      refocusBox();
    }
  };

  const handlePhotoFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 6 - draft.photos.length);
    const chosen = Array.from(files).slice(0, remainingSlots);
    const compressed = await Promise.all(
      chosen.map(async (f) => {
        const res = await compressPhoto(f);
        return {
          id: uuid(),
          blob: res.blob,
          width: res.width,
          height: res.height,
        };
      })
    );
    if (compressed.length > 0) {
      addPhotos(compressed);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    refocusBox();
  };

  const handleDiscard = async () => {
    const snapshot = {
      ...draft,
      photos: draft.photos.slice(),
      pendingTagIds: draft.pendingTagIds.slice(),
    };
    await clearDraft();
    useReminderStore.getState().dispatch({ type: 'DISCARD' }, Date.now());
    refocusBox();
    showToast({
      message: 'Draft discarded',
      actionLabel: 'Undo',
      durationMs: 8_000,
      onAction: async () => {
        await restoreSnapshot(snapshot);
        refocusBox();
      },
    });
  };

  const hasDraft = draft.text.length > 0 || draft.photos.length > 0;
  let statusLine = '';
  if (reminderStatus === 'Alerting') {
    statusLine = "Unsaved note — say 'press enter' or tap Save";
  } else if (hasDraft) {
    statusLine = 'Draft saved on this device';
  }

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-3 sm:space-y-4">
      <header className="border-b border-[var(--rule)] pb-2.5 sm:pb-3">
        <p className="m-0 text-[0.95rem] font-medium text-[var(--ink-muted)] tabular-nums">
          {formatTime(now)}
        </p>
        <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold tracking-tight text-[var(--ink)]">
          {formatCaptureDate(now)}
        </h1>
      </header>

      <CaptureBox
        textareaRef={textareaRef}
        value={draft.text}
        onChangeText={(next) => setText(next)}
        onSaveRequest={handleSave}
        onAddPhotos={(photos) => addPhotos(photos)}
        shake={shake}
      />

      {statusLine ? (
        <div className="text-[0.95rem] text-[var(--ink-muted)]" aria-live="polite">
          <p className={`m-0 ${reminderStatus === 'Alerting' ? 'font-semibold text-[var(--ink)]' : ''}`}>
            {statusLine}
          </p>
        </div>
      ) : null}

      <PhotoStrip photos={draft.photos} onRemove={removePhoto} />

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={(e) => void handlePhotoFiles(e.target.files)}
          className="sr-only"
          aria-label="Add photo"
        />
        <Button
          variant="secondary"
          icon={<Camera size={22} strokeWidth={1.75} />}
          disabled={draft.photos.length >= 6}
          onClick={() => fileInputRef.current?.click()}
        >
          Add photo{draft.photos.length > 0 ? ` (${draft.photos.length}/6)` : ''}
        </Button>

        <WhisperMic
          onTranscript={(spoken, shouldAutoSave) => {
            const current = textareaRef.current?.value ?? draft.text;
            const next = spoken
              ? current
                ? `${current.trimEnd()} ${spoken}`
                : spoken
              : current;
            if (textareaRef.current) {
              textareaRef.current.value = next;
            }
            setText(next);
            if (shouldAutoSave && next.trim().length > 0) {
              void saveCurrentDraft({
                rawTextFromRef: next,
                queryClient,
                existingTags: tags,
                onAfterSave: refocusBox,
              });
            } else {
              refocusBox();
            }
          }}
        />

        {showFallbackMic ? (
          <FallbackMic
            onTranscript={(spoken) => {
              const current = textareaRef.current?.value ?? draft.text;
              const next = current ? `${current.trimEnd()} ${spoken}` : spoken;
              setText(next);
              refocusBox();
            }}
          />
        ) : null}
      </div>

      <TagChips
        selectedTagIds={draft.pendingTagIds}
        onToggleTag={toggleTag}
        onCloseInput={refocusBox}
      />

      <div className="pt-2 space-y-2">
        <Button variant="primary" size="lg" className="w-full" onClick={() => void handleSave()}>
          Save note
        </Button>

        {hasDraft ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void handleDiscard()}
              className="min-h-[48px] px-4 text-[0.95rem] font-medium text-[var(--ink-muted)] underline underline-offset-4 cursor-pointer hover:text-[var(--danger)]"
            >
              Discard note
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
