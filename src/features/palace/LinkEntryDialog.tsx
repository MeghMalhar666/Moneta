import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { formatShortDate, formatTime } from '../../lib/dates';
import { useSearchEntries } from '../../lib/queries/entries';
import { useTags } from '../../lib/queries/tags';

interface LinkEntryDialogProps {
  open: boolean;
  linkedEntryIds: Set<string>;
  onClose: () => void;
  onLink: (entryId: string) => Promise<void>;
}

export function LinkEntryDialog({
  open,
  linkedEntryIds,
  onClose,
  onLink,
}: LinkEntryDialogProps) {
  const [q, setQ] = useState('');
  const [tagId, setTagId] = useState('');
  const { data: tags = [] } = useTags();
  const { data: entries = [], isLoading } = useSearchEntries({
    q,
    tagId: tagId || undefined,
  });

  return (
    <Sheet open={open} onClose={onClose} title="Link a note to this place">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
            placeholder="Search notes…"
            aria-label="Search notes to link"
            className="min-h-[48px] rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
          />
          <select
            value={tagId}
            onChange={(e) => setTagId(e.target.value)}
            aria-label="Filter by tag"
            className="min-h-[48px] rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <p className="text-[0.95rem] text-[var(--ink-muted)]">Loading notes…</p>
        ) : entries.length === 0 ? (
          <p className="text-[0.95rem] text-[var(--ink-muted)]">No matching notes found.</p>
        ) : (
          <ul className="m-0 list-none divide-y divide-[var(--rule)] rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] p-0">
            {entries.slice(0, 25).map((entry) => {
              const alreadyLinked = linkedEntryIds.has(entry.id);
              return (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.82rem] text-[var(--ink-muted)] tabular-nums">
                      {formatShortDate(entry.entry_date)} · {formatTime(entry.started_at)}
                    </div>
                    <div className="truncate text-[0.95rem] font-medium text-[var(--ink)]">
                      {entry.text || 'Photo note'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyLinked}
                    onClick={() => void onLink(entry.id)}
                    className="min-h-[48px] shrink-0 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-3.5 text-[0.9rem] font-semibold text-[var(--ink)] cursor-pointer disabled:opacity-55 disabled:cursor-default hover:bg-[var(--paper)]"
                  >
                    {alreadyLinked ? (
                      <>
                        <Check size={16} strokeWidth={2} aria-hidden="true" />
                        <span>Linked</span>
                      </>
                    ) : (
                      <>
                        <Link2 size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Link</span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
