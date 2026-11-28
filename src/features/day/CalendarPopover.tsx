import { useMemo, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import { Sheet } from '../../components/Sheet';
import { localDate, routeDateToDate } from '../../lib/dates';
import { useEntryDays } from '../../lib/queries/entries';

interface CalendarPopoverProps {
  open: boolean;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onClose: () => void;
}

export function CalendarPopover({
  open,
  selectedDate,
  onSelectDate,
  onClose,
}: CalendarPopoverProps) {
  const initialDate = useMemo(() => routeDateToDate(selectedDate), [selectedDate]);
  const [month, setMonth] = useState<Date>(initialDate);

  const from = format(startOfMonth(month), 'yyyy-MM-dd');
  const to = format(endOfMonth(month), 'yyyy-MM-dd');
  const { data: activeDays = [] } = useEntryDays(from, to);

  const hasNoteDates = useMemo(
    () => activeDays.map((d) => routeDateToDate(d)),
    [activeDays]
  );

  return (
    <Sheet open={open} onClose={onClose} title="Choose a date" maxWidthClass="max-w-[420px]">
      <div className="flex flex-col items-center">
        <DayPicker
          mode="single"
          selected={initialDate}
          month={month}
          onMonthChange={setMonth}
          onSelect={(day) => {
            if (day) {
              onSelectDate(localDate(day));
              onClose();
            }
          }}
          modifiers={{ hasNotes: hasNoteDates }}
          modifiersClassNames={{
            hasNotes: 'moneta-day-has-notes',
          }}
          className="moneta-calendar"
        />
        <p className="mt-2 text-[0.89rem] text-[var(--ink-muted)]">
          Dates with a dot have saved notes.
        </p>
      </div>
      <style>{`
        .moneta-calendar {
          --rdp-accent-color: var(--accent);
          --rdp-accent-background-color: var(--paper);
          font-family: var(--font-sans);
          color: var(--ink);
        }
        .moneta-calendar .rdp-months {
          display: flex;
          justify-content: center;
        }
        .moneta-calendar .rdp-month_caption {
          font-family: var(--font-serif);
          font-size: 1.2rem;
          font-weight: 600;
          padding-bottom: 0.5rem;
          text-align: center;
        }
        .moneta-calendar .rdp-nav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5rem;
        }
        .moneta-calendar .rdp-button_previous,
        .moneta-calendar .rdp-button_next {
          min-width: 48px;
          min-height: 48px;
          border: 1px solid var(--rule);
          border-radius: 8px;
          background: var(--paper);
          color: var(--ink);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .moneta-calendar .rdp-month_grid {
          border-collapse: collapse;
        }
        .moneta-calendar .rdp-weekday {
          padding: 0.25rem;
          font-size: 0.85rem;
          color: var(--ink-muted);
          text-align: center;
        }
        .moneta-calendar .rdp-day {
          position: relative;
          padding: 2px;
          text-align: center;
        }
        .moneta-calendar .rdp-day_button {
          width: 44px;
          height: 44px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--ink);
          font-size: 0.95rem;
          font-variant-numeric: tabular-nums;
          cursor: pointer;
        }
        .moneta-calendar .rdp-day_button:hover {
          background: var(--paper);
          border-color: var(--rule);
        }
        .moneta-calendar .rdp-selected .rdp-day_button {
          background: var(--accent);
          color: var(--accent-ink);
          font-weight: 700;
        }
        .moneta-calendar .moneta-day-has-notes .rdp-day_button::after {
          content: '';
          position: absolute;
          bottom: 6px;
          left: 50%;
          transform: translateX(-50%);
          width: 6px;
          height: 6px;
          border-radius: 9999px;
          background-color: var(--accent);
        }
        .moneta-calendar .rdp-selected.moneta-day-has-notes .rdp-day_button::after {
          background-color: var(--accent-ink);
        }
      `}</style>
    </Sheet>
  );
}
