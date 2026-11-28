import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { Calendar, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toast';
import { dataAdapter } from '../../lib/data';
import {
  formatDayHeader,
  localDate,
  parseRouteDate,
  routeDateToDate,
} from '../../lib/dates';
import { enqueueOutbox } from '../../lib/outbox';
import { resolveInkColor } from '../../lib/palette';
import { entryKeys, useEntriesByDate } from '../../lib/queries/entries';
import { tagKeys, useTags } from '../../lib/queries/tags';
import { useThemeMode } from '../../lib/useThemeMode';
import type { DraftPhoto, Entry } from '../../types/moneta';
import { CalendarPopover } from './CalendarPopover';
import { EntryCard } from './EntryCard';
import { EntryEditor } from './EntryEditor';
import { PhotoViewer } from './PhotoViewer';

export function DayScreen() {
  const { date: routeDateParam } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isDark = useThemeMode();

  const dateStr = parseRouteDate(routeDateParam);
  const todayStr = localDate(new Date());
  const isToday = dateStr === todayStr;
  const highlightId = searchParams.get('highlight');

  const { data: entries = [], isLoading } = useEntriesByDate(dateStr);
  const { data: allTags = [] } = useTags();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [filterTagId, setFilterTagId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const visibleEntries = useMemo(() => {
    if (!filterTagId) return entries;
    return entries.filter((e) => e.tags.some((t) => t.id === filterTagId));
  }, [entries, filterTagId]);

  // Auto-scroll to highlighted entry, or to newest on today
  useEffect(() => {
    if (isLoading || visibleEntries.length === 0) return;
    if (highlightId) {
      const el = document.getElementById(`entry-${highlightId}`);
      if (el) {
        el.scrollIntoView({ block: 'center' });
        return;
      }
    }
    if (isToday) {
      const last = visibleEntries[visibleEntries.length - 1];
      const el = document.getElementById(`entry-${last.id}`);
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [isLoading, highlightId, isToday, visibleEntries]);

  const goDay = (delta: number) => {
    const next = format(addDays(routeDateToDate(dateStr), delta), 'yyyy-MM-dd');
    navigate(`/day/${next}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const handleSaveEdit = async (payload: {
    entry: Entry;
    text: string;
    startedAtIso: string;
    entryDate: string;
    tagIds: string[];
    removedPhotoIds: string[];
    addedPhotos: DraftPhoto[];
  }) => {
    const editedAt = new Date().toISOString();
    const photoInputs = payload.addedPhotos.map((p) => ({
      id: p.id,
      storage_path: `${payload.entry.user_id}/${payload.entry.id}/${p.id}.jpg`,
      blob: p.blob,
      width: p.width,
      height: p.height,
    }));

    if (dataAdapter.mode === 'local') {
      await dataAdapter.updateEntry({
        id: payload.entry.id,
        text: payload.text,
        started_at: payload.startedAtIso,
        edited_at: editedAt,
        entry_date: payload.entryDate,
        tagIds: payload.tagIds,
        removedPhotoIds: payload.removedPhotoIds,
        addedPhotos: photoInputs,
      });
    } else {
      await enqueueOutbox({
        kind: 'update_entry',
        payload: {
          id: payload.entry.id,
          text: payload.text,
          started_at: payload.startedAtIso,
          edited_at: editedAt,
          entry_date: payload.entryDate,
          tagIds: payload.tagIds,
          removedPhotoIds: payload.removedPhotoIds,
        },
        photoBlobs: photoInputs,
      });
    }

    void queryClient.invalidateQueries({ queryKey: entryKeys.all });
    void queryClient.invalidateQueries({ queryKey: tagKeys.all });

    if (payload.entryDate !== dateStr) {
      showToast({
        message: `Moved to ${formatDayHeader(payload.entryDate)}`,
        linkTo: `/day/${payload.entryDate}`,
        linkLabel: 'Open day',
      });
    } else {
      showToast({ message: 'Note updated' });
    }
  };

  const handleDelete = async (entry: Entry) => {
    const deletedAt = new Date().toISOString();
    // Optimistically remove from current day cache
    queryClient.setQueryData<Entry[]>(entryKeys.day(dateStr), (old = []) =>
      old.filter((e) => e.id !== entry.id)
    );
    await dataAdapter.softDeleteEntry(entry.id, deletedAt);

    let undone = false;
    showToast({
      message: 'Note deleted',
      actionLabel: 'Undo',
      durationMs: 8_000,
      onAction: async () => {
        undone = true;
        await dataAdapter.restoreEntry(entry.id);
        void queryClient.invalidateQueries({ queryKey: entryKeys.all });
        void queryClient.invalidateQueries({ queryKey: tagKeys.all });
      },
      onExpire: async () => {
        if (!undone) {
          await dataAdapter.purgeEntry(entry.id);
          void queryClient.invalidateQueries({ queryKey: entryKeys.all });
          void queryClient.invalidateQueries({ queryKey: tagKeys.all });
        }
      },
    });
  };

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-5">
      <header className="space-y-3 border-b border-[var(--rule)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
            {formatDayHeader(dateStr)}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {!isToday ? (
              <Button variant="secondary" onClick={() => navigate(`/day/${todayStr}`)}>
                Today
              </Button>
            ) : null}
            <Button
              variant="secondary"
              icon={<Calendar size={20} strokeWidth={1.75} />}
              onClick={() => setCalendarOpen(true)}
            >
              Calendar
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={<ChevronLeft size={20} strokeWidth={1.75} />}
              onClick={() => goDay(-1)}
            >
              Previous day
            </Button>
            <Button
              variant="secondary"
              icon={<ChevronRight size={20} strokeWidth={1.75} />}
              onClick={() => goDay(1)}
            >
              Next day
            </Button>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 min-w-[200px] sm:max-w-[280px]">
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search notes…"
              aria-label="Search all notes"
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-3 text-[0.95rem] text-[var(--ink)]"
            />
            <button
              type="submit"
              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-3.5 text-[0.95rem] font-medium text-[var(--ink)] cursor-pointer hover:bg-[var(--paper)]"
            >
              <Search size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Find</span>
            </button>
          </form>
        </div>

        {allTags.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto pt-1">
            <button
              type="button"
              onClick={() => setFilterTagId(null)}
              className={`min-h-[48px] shrink-0 rounded-[4px] border px-3 text-[0.9rem] font-medium cursor-pointer ${
                filterTagId === null
                  ? 'border-[var(--ink)] bg-[var(--paper)] font-semibold text-[var(--ink)]'
                  : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]'
              }`}
            >
              All tags
            </button>
            {allTags.map((tag) => {
              const selected = filterTagId === tag.id;
              const ink = resolveInkColor(tag.color, isDark);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setFilterTagId(selected ? null : tag.id)}
                  style={{ borderLeftWidth: '4px', borderLeftColor: ink }}
                  className={`min-h-[48px] shrink-0 inline-flex items-center gap-1.5 rounded-[4px] border px-3 text-[0.9rem] cursor-pointer ${
                    selected
                      ? 'border-[var(--ink)] bg-[var(--paper)] font-semibold text-[var(--ink)]'
                      : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]'
                  }`}
                >
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </header>

      {isLoading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border-b border-[var(--rule)] py-5">
              <div className="h-5 w-24 rounded bg-[var(--rule)]/50 mb-3" />
              <div className="h-4 w-3/4 rounded bg-[var(--rule)]/40" />
            </div>
          ))}
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-8 text-center space-y-4">
          <p className="m-0 text-[1.111rem] text-[var(--ink-muted)]">
            {filterTagId ? 'No notes with this tag on this day.' : 'Nothing recorded on this day.'}
          </p>
          {isToday && !filterTagId ? (
            <Link
              to="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[8px] bg-[var(--accent)] px-6 font-semibold text-[var(--accent-ink)] no-underline"
            >
              Record something
            </Link>
          ) : null}
        </div>
      ) : (
        <div>
          {visibleEntries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              highlighted={highlightId === entry.id}
              onEdit={setEditingEntry}
              onDelete={handleDelete}
              onOpenPhoto={setViewerUrl}
            />
          ))}
        </div>
      )}

      <CalendarPopover
        open={calendarOpen}
        selectedDate={dateStr}
        onSelectDate={(d) => navigate(`/day/${d}`)}
        onClose={() => setCalendarOpen(false)}
      />

      <EntryEditor
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={handleSaveEdit}
      />

      <PhotoViewer src={viewerUrl} onClose={() => setViewerUrl(null)} />
    </section>
  );
}
