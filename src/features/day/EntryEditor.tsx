import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import {
  applyTimeToDate,
  formatTimeInputValue,
  localDate,
} from '../../lib/dates';
import { uuid } from '../../lib/ids';
import { compressPhoto } from '../../lib/images';
import { usePhotoUrls } from '../../lib/queries/photos';
import type { DraftPhoto, Entry } from '../../types/moneta';
import { TagPicker } from '../tags/TagPicker';

interface EntryEditorProps {
  entry: Entry | null;
  onClose: () => void;
  onSave: (payload: {
    entry: Entry;
    text: string;
    startedAtIso: string;
    entryDate: string;
    tagIds: string[];
    removedPhotoIds: string[];
    addedPhotos: DraftPhoto[];
  }) => Promise<void>;
}

export function EntryEditor({ entry, onClose, onSave }: EntryEditorProps) {
  if (!entry) return null;
  return <EntryEditorInner key={entry.id} entry={entry} onClose={onClose} onSave={onSave} />;
}

function EntryEditorInner({
  entry,
  onClose,
  onSave,
}: {
  entry: Entry;
  onClose: () => void;
  onSave: EntryEditorProps['onSave'];
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState(entry.text);
  const [dateStr, setDateStr] = useState(entry.entry_date);
  const [timeStr, setTimeStr] = useState(formatTimeInputValue(entry.started_at));
  const [tagIds, setTagIds] = useState<string[]>(entry.tags.map((t) => t.id));
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [addedPhotos, setAddedPhotos] = useState<DraftPhoto[]>([]);
  const [addedUrls, setAddedUrls] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const { data: existingPhotoUrls = {} } = usePhotoUrls(entry.photos);
  const remainingExistingPhotos = entry.photos.filter((p) => !removedPhotoIds.includes(p.id));
  const totalPhotos = remainingExistingPhotos.length + addedPhotos.length;

  const handleAddFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const slots = Math.max(0, 6 - totalPhotos);
    const chosen = Array.from(files).slice(0, slots);
    const compressed = await Promise.all(
      chosen.map(async (f) => {
        const res = await compressPhoto(f);
        const id = uuid();
        const url = URL.createObjectURL(res.blob);
        setAddedUrls((prev) => ({ ...prev, [id]: url }));
        return { id, blob: res.blob, width: res.width, height: res.height };
      })
    );
    setAddedPhotos((prev) => [...prev, ...compressed]);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trimEnd();
    if (!cleaned && totalPhotos === 0) return;

    setSaving(true);
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const base = new Date(entry.started_at);
      if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
        base.setFullYear(y, m - 1, d);
      }
      const nextDateObj = applyTimeToDate(base.toISOString(), timeStr);
      const nextStartedAt = nextDateObj.toISOString();
      const nextEntryDate = localDate(nextDateObj);

      await onSave({
        entry,
        text: cleaned,
        startedAtIso: nextStartedAt,
        entryDate: nextEntryDate,
        tagIds,
        removedPhotoIds,
        addedPhotos,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title="Edit note">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[0.95rem] font-medium text-[var(--ink)]">Date</span>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[0.95rem] font-medium text-[var(--ink)]">Time</span>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)] tabular-nums"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[0.95rem] font-medium text-[var(--ink)]">Note</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            className="w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 py-2.5 text-[1rem] text-[var(--ink)]"
          />
        </label>

        <div className="space-y-2">
          <span className="block text-[0.95rem] font-medium text-[var(--ink)]">Photos</span>
          <div className="flex flex-wrap gap-2.5">
            {remainingExistingPhotos.map((p, idx) => (
              <div
                key={p.id}
                className="relative h-20 w-20 overflow-hidden rounded-[6px] border border-[var(--ink)]"
              >
                {existingPhotoUrls[p.id] ? (
                  <img
                    src={existingPhotoUrls[p.id]}
                    alt={`Existing photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setRemovedPhotoIds((prev) => [...prev, p.id])}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute right-0 top-0 min-h-[48px] min-w-[48px] inline-flex items-start justify-end p-1 cursor-pointer"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]">
                    <X size={14} strokeWidth={2} />
                  </span>
                </button>
              </div>
            ))}
            {addedPhotos.map((p, idx) => (
              <div
                key={p.id}
                className="relative h-20 w-20 overflow-hidden rounded-[6px] border border-[var(--ink)]"
              >
                {addedUrls[p.id] ? (
                  <img
                    src={addedUrls[p.id]}
                    alt={`New photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setAddedPhotos((prev) => prev.filter((ap) => ap.id !== p.id))}
                  aria-label={`Remove new photo ${idx + 1}`}
                  className="absolute right-0 top-0 min-h-[48px] min-w-[48px] inline-flex items-start justify-end p-1 cursor-pointer"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]">
                    <X size={14} strokeWidth={2} />
                  </span>
                </button>
              </div>
            ))}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleAddFiles(e.target.files)}
            className="sr-only"
          />
          <Button
            variant="secondary"
            icon={<Camera size={20} strokeWidth={1.75} />}
            disabled={totalPhotos >= 6}
            onClick={() => fileRef.current?.click()}
          >
            Add photo
          </Button>
        </div>

        <div className="space-y-1">
          <span className="block text-[0.95rem] font-medium text-[var(--ink)]">Tags</span>
          <TagPicker selectedTagIds={tagIds} onChange={setTagIds} />
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
