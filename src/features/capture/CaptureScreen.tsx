import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trash2 } from 'lucide-react';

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

function getGreeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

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
    statusLine = "Unsaved note — say 'press enter' or tap Save note";
  } else if (hasDraft) {
    statusLine = 'Draft automatically saved on this device';
  }

  return (
    <section className="mx-auto w-full max-w-[700px] space-y-5">
      {/* Editorial Header */}
      <header className="space-y-1 border-b border-[var(--rule)] pb-4">
        <div className="flex items-center justify-between text-[0.84rem] text-[var(--ink-muted)]">
          <span className="font-medium tracking-wide uppercase">{getGreeting(now)}</span>
          <span className="tabular-nums font-medium">{formatTime(now)}</span>
        </div>
        <h1 className="font-serif-display m-0 text-[2rem] sm:text-[2.25rem] font-semibold tracking-tight text-[var(--ink)] leading-tight">
          {formatCaptureDate(now)}
        </h1>
        <p className="text-[0.92rem] text-[var(--ink-secondary)] m-0">
          A quiet journal for your memories. Speak naturally or write.
        </p>
      </header>

      {/* Primary Writing Surface */}
      <div className="space-y-3">
        <CaptureBox
          textareaRef={textareaRef}
          value={draft.text}
          onChangeText={(next) => setText(next)}
          onSaveRequest={handleSave}
          onAddPhotos={(photos) => addPhotos(photos)}
          shake={shake}
        />

        {statusLine ? (
          <div className="flex items-center gap-2 px-1 text-[0.84rem] text-[var(--ink-muted)]" aria-live="polite">
            <span
              className={`h-2 w-2 rounded-full ${
                reminderStatus === 'Alerting' ? 'bg-[#F2C46A] animate-ping' : 'bg-[#AEAC78]'
              }`}
            />
            <p className={`m-0 ${reminderStatus === 'Alerting' ? 'font-semibold text-[#543E11]' : ''}`}>
              {statusLine}
            </p>
          </div>
        ) : null}
      </div>

      {/* Photo Strip */}
      <PhotoStrip photos={draft.photos} onRemove={removePhoto} />

      {/* Actions Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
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

        <button
          type="button"
          disabled={draft.photos.length >= 6}
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-md border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.88rem] font-medium text-[var(--ink)] cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed hover:border-[var(--rule-dark)] hover:bg-[var(--paper)] transition-colors"
        >
          <ImagePlus size={16} strokeWidth={2} className="text-[var(--ink-secondary)]" aria-hidden="true" />
          <span>Add photo{draft.photos.length > 0 ? ` (${draft.photos.length}/6)` : ''}</span>
        </button>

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

      {/* Tag Chips */}
      <TagChips
        selectedTagIds={draft.pendingTagIds}
        onToggleTag={toggleTag}
        onCloseInput={refocusBox}
      />

      {/* Save Button & Actions */}
      <div className="pt-3 space-y-3">
        <Button
          variant="primary"
          size="lg"
          className="w-full shadow-sm text-[1.05rem]"
          onClick={() => void handleSave()}
        >
          Save note
        </Button>

        {hasDraft ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void handleDiscard()}
              className="inline-flex items-center gap-1.5 py-2 px-3 text-[0.85rem] font-medium text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer transition-colors"
            >
              <Trash2 size={14} />
              <span>Discard note</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
