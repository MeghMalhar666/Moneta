import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatShortDate, formatTime } from '../../lib/dates';
import { resolveInkColor } from '../../lib/palette';
import { useSearchEntries } from '../../lib/queries/entries';
import { useTags } from '../../lib/queries/tags';
import { useThemeMode } from '../../lib/useThemeMode';

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <strong key={idx} className="font-bold underline decoration-[var(--accent)] decoration-2">
            {part}
          </strong>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export function SearchScreen() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isDark = useThemeMode();
  const { data: tags = [] } = useTags();

  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [tagId, setTagId] = useState(searchParams.get('tag') ?? '');
  const [from, setFrom] = useState(searchParams.get('from') ?? '');
  const [to, setTo] = useState(searchParams.get('to') ?? '');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(q);
      const next = new URLSearchParams();
      if (q.trim()) next.set('q', q.trim());
      if (tagId) next.set('tag', tagId);
      if (from) next.set('from', from);
      if (to) next.set('to', to);
      setSearchParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q, tagId, from, to, setSearchParams]);

  const { data: results = [], isLoading } = useSearchEntries({
    q: debouncedQ,
    tagId: tagId || undefined,
    from: from || undefined,
    to: to || undefined,
  });

  const hasFilter = Boolean(debouncedQ.trim() || tagId || from || to);

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-5">
      <header className="border-b border-[var(--rule)] pb-3">
        <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
          Search notes
        </h1>
      </header>

      <div className="space-y-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-4">
        <label className="block space-y-1">
          <span className="text-[0.95rem] font-medium text-[var(--ink)]">Words to find</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
            placeholder="Speak or type words from a note…"
            className="min-h-[52px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3.5 text-[1.05rem] text-[var(--ink)]"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-[0.89rem] font-medium text-[var(--ink-muted)]">Tag</span>
            <select
              value={tagId}
              onChange={(e) => setTagId(e.target.value)}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[0.95rem] text-[var(--ink)]"
            >
              <option value="">Any tag</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[0.89rem] font-medium text-[var(--ink-muted)]">From date</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[0.95rem] text-[var(--ink)] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[0.89rem] font-medium text-[var(--ink-muted)]">To date</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[0.95rem] text-[var(--ink)] tabular-nums"
            />
          </label>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-8 text-center">
          <p className="m-0 text-[1.05rem] text-[var(--ink-muted)]">
            {hasFilter && debouncedQ.trim()
              ? `Nothing found for '${debouncedQ.trim()}'. Try fewer words.`
              : 'Nothing found. Try another word or date range.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--rule)] rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]">
          {results.map((entry) => (
            <Link
              key={entry.id}
              to={`/day/${entry.entry_date}?highlight=${entry.id}`}
              className="block px-4 py-4 text-[var(--ink)] no-underline hover:bg-[var(--paper)]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.89rem] text-[var(--ink-muted)] tabular-nums">
                <span className="font-semibold text-[var(--ink)]">
                  {formatShortDate(entry.entry_date)}
                </span>
                <span>{formatTime(entry.started_at)}</span>
              </div>
              <p className="m-0 mt-1 text-[1rem] leading-[1.55] text-[var(--ink)]">
                <HighlightText text={entry.text || 'Photo note'} query={debouncedQ} />
              </p>
              {entry.tags.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <span
                      key={tag.id}
                      style={{
                        borderLeftWidth: '3px',
                        borderLeftColor: resolveInkColor(tag.color, isDark),
                      }}
                      className="rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] px-2 py-0.5 text-[0.82rem] text-[var(--ink)]"
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
