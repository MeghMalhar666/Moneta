import { CloudOff, Pencil, Trash2 } from 'lucide-react';
import { formatTime } from '../../lib/dates';
import { resolveInkColor } from '../../lib/palette';
import { usePhotoUrls } from '../../lib/queries/photos';
import { useThemeMode } from '../../lib/useThemeMode';
import type { Entry } from '../../types/moneta';

interface EntryCardProps {
  entry: Entry;
  highlighted?: boolean;
  onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
  onOpenPhoto: (url: string) => void;
}

export function EntryCard({
  entry,
  highlighted = false,
  onEdit,
  onDelete,
  onOpenPhoto,
}: EntryCardProps) {
  const isDark = useThemeMode();
  const { data: photoUrls = {} } = usePhotoUrls(entry.photos);

  return (
    <article
      id={`entry-${entry.id}`}
      className={`group relative border-b border-[var(--rule)] py-5 transition-colors ${
        highlighted
          ? 'outline-2 outline-[var(--accent)] outline-offset-4 rounded-[4px] bg-[var(--surface)] px-3 -mx-3'
          : ''
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-5">
        {/* Margin time column */}
        <div className="flex items-center justify-between sm:block sm:w-28 sm:shrink-0 sm:pt-0.5">
          <time
            dateTime={entry.started_at}
            className="tabular-nums text-[1.111rem] font-semibold text-[var(--ink)]"
          >
            {formatTime(entry.started_at)}
          </time>
          {entry.edited_at ? (
            <div className="text-[0.8rem] text-[var(--ink-muted)]">Edited</div>
          ) : null}
          {entry.pendingSync ? (
            <div
              className="mt-1 inline-flex items-center gap-1 text-[0.8rem] text-[var(--ink-muted)]"
              title="Waiting to sync"
            >
              <CloudOff size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Offline</span>
            </div>
          ) : null}
        </div>

        {/* Diary page content column */}
        <div className="flex-1 min-w-0 space-y-3 sm:border-l sm:border-[var(--rule)] sm:pl-5">
          {entry.text ? (
            <p className="m-0 whitespace-pre-wrap break-words text-[1.05rem] leading-[1.6] text-[var(--ink)]">
              {entry.text}
            </p>
          ) : (
            <p className="m-0 italic text-[0.95rem] text-[var(--ink-muted)]">Photo note</p>
          )}

          {entry.photos.length > 0 ? (
            <div className="flex flex-wrap gap-2.5">
              {entry.photos.map((p, idx) => {
                const url = photoUrls[p.id];
                return url ? (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenPhoto(url)}
                    className="h-24 w-24 overflow-hidden rounded-[6px] border border-[var(--ink)] bg-[var(--surface)] cursor-pointer"
                  >
                    <img
                      src={url}
                      alt={`Note photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    key={p.id}
                    className="h-24 w-24 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)]"
                  />
                );
              })}
            </div>
          ) : null}

          {entry.tags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {entry.tags.map((tag) => {
                const ink = resolveInkColor(tag.color, isDark);
                return (
                  <span
                    key={tag.id}
                    style={{ borderLeftWidth: '3px', borderLeftColor: ink }}
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--olive-bg)] bg-[var(--olive-bg)] px-2.5 py-1 text-[0.89rem] font-medium text-[var(--olive-ink)]"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: ink }}
                      aria-hidden="true"
                    />
                    <span>{tag.name}</span>
                  </span>
                );
              })}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEdit(entry)}
              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.95rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
            >
              <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(entry)}
              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.95rem] font-medium text-[var(--danger)] cursor-pointer hover:border-[var(--danger)]"
            >
              <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
