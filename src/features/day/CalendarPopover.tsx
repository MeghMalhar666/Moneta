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
    <Sheet open={open} onClose={onClose} title="Select a date" maxWidthClass="max-w-[420px]">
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
        <div className="mt-4 flex items-center gap-2 text-[0.82rem] text-[var(--ink-muted)]">
          <span className="h-2 w-2 rounded-full bg-[#F2C46A]" />
          <span>Dates with a dot have saved notes</span>
        </div>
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
          font-size: 1.15rem;
          font-weight: 600;
          padding-bottom: 0.75rem;
          text-align: center;
          color: var(--ink);
        }
        .moneta-calendar .rdp-nav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5rem;
        }
        .moneta-calendar .rdp-button_previous,
        .moneta-calendar .rdp-button_next {
          min-width: 38px;
          min-height: 38px;
          border: 1px solid var(--rule);
          border-radius: 6px;
          background: var(--paper);
          color: var(--ink);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: border-color 150ms;
        }
        .moneta-calendar .rdp-button_previous:hover,
        .moneta-calendar .rdp-button_next:hover {
          border-color: var(--ink);
        }
        .moneta-calendar .rdp-month_grid {
          border-collapse: collapse;
        }
        .moneta-calendar .rdp-weekday {
          padding: 0.35rem;
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: uppercase;
          color: var(--ink-muted);
          text-align: center;
        }
        .moneta-calendar .rdp-day {
          position: relative;
          padding: 2px;
          text-align: center;
        }
        .moneta-calendar .rdp-day_button {
          width: 40px;
          height: 40px;
          border-radius: 6px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--ink);
          font-size: 0.92rem;
          font-variant-numeric: tabular-nums;
          cursor: pointer;
          transition: all 150ms;
        }
        .moneta-calendar .rdp-day_button:hover {
          background: #FDF6E2;
          border-color: #F2C46A;
        }
        .moneta-calendar .rdp-selected .rdp-day_button {
          background: var(--accent);
          color: var(--accent-ink);
          font-weight: 600;
        }
        .moneta-calendar .moneta-day-has-notes .rdp-day_button::after {
          content: '';
          position: absolute;
          bottom: 5px;
          left: 50%;
          transform: translateX(-50%);
          width: 5px;
          height: 5px;
          border-radius: 9999px;
          background-color: #F2C46A;
        }
        .moneta-calendar .rdp-selected.moneta-day-has-notes .rdp-day_button::after {
          background-color: #F2C46A;
        }
      `}</style>
    </Sheet>
  );
}
