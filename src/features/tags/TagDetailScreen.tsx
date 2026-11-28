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
    <section className="mx-auto w-full max-w-[680px] space-y-5">
      <div className="flex items-center gap-2">
        <Link
          to="/tags"
          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.95rem] font-medium text-[var(--ink)] no-underline hover:border-[var(--ink)]"
        >
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>All tags</span>
        </Link>
      </div>

      <header className="space-y-4 border-b border-[var(--rule)] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="h-5 w-5 rounded-[3px] shrink-0"
            style={{ backgroundColor: ink }}
            aria-hidden="true"
          />
          <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
            {tag?.name ?? 'Tag'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Time period"
            className="inline-flex rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] p-1"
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
                  className={`min-h-[44px] rounded-[6px] px-4 text-[0.95rem] font-medium cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--ink)] hover:bg-[var(--paper)]'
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
                icon={<ChevronLeft size={18} strokeWidth={1.75} />}
                onClick={() => stepPeriod(-1)}
              >
                Prev
              </Button>
              <span className="min-w-[130px] text-center font-semibold text-[1rem] text-[var(--ink)]">
                {periodLabel}
              </span>
              <Button
                variant="secondary"
                icon={<ChevronRight size={18} strokeWidth={1.75} />}
                onClick={() => stepPeriod(1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-8 text-center">
          <p className="m-0 text-[1.05rem] text-[var(--ink-muted)]">
            No notes under this tag for {periodLabel.toLowerCase()}.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([key, group]) => (
            <section key={key} className="space-y-2">
              <h2 className="m-0 text-[0.85rem] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                {group.label} · {group.items.length}{' '}
                {group.items.length === 1 ? 'note' : 'notes'}
              </h2>
              <div className="divide-y divide-[var(--rule)] rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]">
                {group.items.map((entry) => (
                  <Link
                    key={entry.id}
                    to={`/day/${entry.entry_date}?highlight=${entry.id}`}
                    className="block px-4 py-3.5 text-[var(--ink)] no-underline hover:bg-[var(--paper)]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.89rem] text-[var(--ink-muted)] tabular-nums">
                      <span>{formatShortDate(entry.entry_date)}</span>
                      <span>{formatTime(entry.started_at)}</span>
                    </div>
                    <p className="m-0 mt-1 text-[1rem] leading-[1.55] text-[var(--ink)]">
                      {entry.text || 'Photo note'}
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
