import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  addMonths,
  addYears,
  endOfMonth,
  endOfYear,
  format,
  startOfMonth,
  startOfYear,
} from 'date-fns';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../components/Button';
import { formatShortDate, formatTime, routeDateToDate } from '../../lib/dates';
import { resolveInkColor } from '../../lib/palette';
import { useEntriesByTag } from '../../lib/queries/entries';
import { useTags } from '../../lib/queries/tags';
import { useThemeMode } from '../../lib/useThemeMode';
import type { Entry } from '../../types/moneta';

type PeriodMode = 'month' | 'year' | 'all';

export function TagDetailScreen() {
  const { id = '' } = useParams();
  const isDark = useThemeMode();
  const { data: tags = [] } = useTags();
  const tag = tags.find((t) => t.id === id);

  const [mode, setMode] = useState<PeriodMode>('month');
  const [cursor, setCursor] = useState(() => new Date());

  const range = useMemo(() => {
    if (mode === 'month') {
      return {
        from: format(startOfMonth(cursor), 'yyyy-MM-dd'),
        to: format(endOfMonth(cursor), 'yyyy-MM-dd'),
      };
    }
    if (mode === 'year') {
      return {
        from: format(startOfYear(cursor), 'yyyy-MM-dd'),
        to: format(endOfYear(cursor), 'yyyy-MM-dd'),
      };
    }
    return undefined;
  }, [mode, cursor]);

  const { data: entries = [], isLoading } = useEntriesByTag(id, range);

  const grouped = useMemo(() => {
    const groups = new Map<string, { label: string; items: Entry[] }>();
    for (const entry of entries) {
      const d = routeDateToDate(entry.entry_date);
      const key = format(d, 'yyyy-MM');
      const label = format(d, 'MMMM yyyy');
      const g = groups.get(key) ?? { label, items: [] };
      g.items.push(entry);
      groups.set(key, g);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const stepPeriod = (delta: number) => {
    if (mode === 'month') setCursor((d) => addMonths(d, delta));
    else if (mode === 'year') setCursor((d) => addYears(d, delta));
  };

  const periodLabel =
    mode === 'month'
      ? format(cursor, 'MMMM yyyy')
      : mode === 'year'
        ? format(cursor, 'yyyy')
        : 'All time';

  const ink = resolveInkColor(tag?.color, isDark);

  return (
    <section className="mx-auto w-full max-w-[760px] space-y-6">
      <div className="flex items-center gap-2">
        <Link
          to="/tags"
          className="inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] no-underline transition-colors"
        >
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>All labels</span>
        </Link>
      </div>

      <header className="space-y-4 border-b border-[var(--rule)] pb-5">
        <div className="flex items-center gap-3">
          <span
            className="h-4 w-4 rounded-full shrink-0 shadow-2xs"
            style={{ backgroundColor: ink }}
            aria-hidden="true"
          />
          <h1 className="font-serif-display m-0 text-[1.85rem] sm:text-[2.1rem] font-semibold text-[var(--ink)] tracking-tight">
            {tag?.name ?? 'Label'}
          </h1>
          <span className="text-[0.85rem] text-[var(--ink-muted)] tabular-nums ml-1">
            ({entries.length} {entries.length === 1 ? 'entry' : 'entries'})
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Time period"
            className="inline-flex rounded-md border border-[var(--rule)] bg-[var(--surface)] p-0.5"
          >
            {(['month', 'year', 'all'] as PeriodMode[]).map((m) => {
              const active = mode === m;
              const label = m === 'month' ? 'Month' : m === 'year' ? 'Year' : 'All time';
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={active}
                  className={`px-3 py-1 rounded-sm text-[0.84rem] font-medium cursor-pointer transition-all ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--paper)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {mode !== 'all' ? (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<ChevronLeft size={15} strokeWidth={2} />}
                onClick={() => stepPeriod(-1)}
              >
                Prev
              </Button>
              <span className="min-w-[120px] text-center font-medium text-[0.92rem] text-[var(--ink)]">
                {periodLabel}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => stepPeriod(1)}
              >
                <span>Next</span>
                <ChevronRight size={15} strokeWidth={2} className="ml-1" />
              </Button>
            </div>
          ) : null}
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-lg border border-[var(--rule)]/60 bg-[var(--surface)] animate-pulse" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-10 text-center space-y-2">
          <p className="font-serif-display text-[1.15rem] text-[var(--ink)] m-0">No notes found</p>
          <p className="text-[0.88rem] text-[var(--ink-muted)] m-0">
            No memories tagged under &ldquo;{tag?.name}&rdquo; for {periodLabel.toLowerCase()}.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([key, group]) => (
            <section key={key} className="space-y-2.5">
              <h2 className="m-0 text-[0.82rem] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-1">
                {group.label} · {group.items.length}{' '}
                {group.items.length === 1 ? 'note' : 'notes'}
              </h2>
              <div className="divide-y divide-[var(--rule)]/70 rounded-lg border border-[var(--rule)] bg-[var(--surface)] shadow-2xs overflow-hidden">
                {group.items.map((entry) => (
                  <Link
                    key={entry.id}
                    to={`/day/${entry.entry_date}?highlight=${entry.id}`}
                    className="block px-4 py-3.5 text-[var(--ink)] no-underline hover:bg-[var(--paper)] transition-colors group"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.82rem] text-[var(--ink-muted)] tabular-nums">
                      <span className="font-medium text-[var(--ink-secondary)]">{formatShortDate(entry.entry_date)}</span>
                      <span>{formatTime(entry.started_at)}</span>
                    </div>
                    <p className="m-0 mt-1 text-[0.98rem] leading-[1.6] text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                      {entry.text || 'Photo memory'}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
