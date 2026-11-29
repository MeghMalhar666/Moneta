import { useState } from 'react';
import { Check, Link2, Search } from 'lucide-react';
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
    <Sheet open={open} onClose={onClose} title="Link a note to this room" maxWidthClass="max-w-[480px]">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="relative">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
              placeholder="Search notes…"
              aria-label="Search notes to link"
              className="h-9 w-full rounded-md border border-[var(--rule)] bg-[var(--paper)] pl-8 pr-2.5 text-[0.88rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
            <Search size={14} className="absolute left-2.5 top-2.5 text-[var(--ink-muted)] pointer-events-none" />
          </div>
          <select
            value={tagId}
            onChange={(e) => setTagId(e.target.value)}
            aria-label="Filter by tag"
            className="h-9 rounded-md border border-[var(--rule)] bg-[var(--paper)] px-2.5 text-[0.88rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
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
          <p className="text-[0.88rem] text-[var(--ink-muted)]">Loading notes…</p>
        ) : entries.length === 0 ? (
          <p className="text-[0.88rem] text-[var(--ink-muted)] italic">No matching notes found.</p>
        ) : (
          <ul className="m-0 list-none divide-y divide-[var(--rule)]/70 rounded-md border border-[var(--rule)] bg-[var(--paper)] p-0 max-h-[300px] overflow-y-auto">
            {entries.slice(0, 25).map((entry) => {
              const alreadyLinked = linkedEntryIds.has(entry.id);
              return (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.75rem] text-[var(--ink-muted)] tabular-nums">
                      {formatShortDate(entry.entry_date)} · {formatTime(entry.started_at)}
                    </div>
                    <div className="truncate text-[0.88rem] font-medium text-[var(--ink)]">
                      {entry.text || 'Photo note'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyLinked}
                    onClick={() => void onLink(entry.id)}
                    className={`h-8 px-2.5 rounded-md text-[0.78rem] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      alreadyLinked
                        ? 'bg-[var(--surface)] text-[var(--ink-muted)] border border-[var(--rule)] cursor-default'
                        : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {alreadyLinked ? (
                      <>
                        <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                        <span>Linked</span>
                      </>
                    ) : (
                      <>
                        <Link2 size={13} strokeWidth={2} aria-hidden="true" />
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
