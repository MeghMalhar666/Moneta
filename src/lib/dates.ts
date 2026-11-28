import { format, isToday, isYesterday, parse, isValid } from 'date-fns';

function toDate(value: Date | string | number): Date {
  if (value instanceof Date) return value;
  return new Date(value);
}

/**
 * Returns local calendar date in yyyy-MM-dd format.
 * entry_date is always the local date of started_at so late-night notes
 * stay on the day the user experienced them.
 */
export function localDate(value: Date | string | number = new Date()): string {
  return format(toDate(value), 'yyyy-MM-dd');
}

export function formatTime(value: Date | string | number): string {
  const d = toDate(value);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function parseRouteDate(param?: string): string {
  if (!param) return localDate(new Date());
  const parsed = parse(param, 'yyyy-MM-dd', new Date());
  if (!isValid(parsed) || format(parsed, 'yyyy-MM-dd') !== param) {
    return localDate(new Date());
  }
  return param;
}

export function routeDateToDate(dateStr: string): Date {
  return parse(dateStr, 'yyyy-MM-dd', new Date());
}

export function formatDayHeader(dateStr: string): string {
  const d = routeDateToDate(dateStr);
  const full = format(d, 'EEEE d MMMM');
  if (isToday(d)) return `Today, ${full}`;
  if (isYesterday(d)) return `Yesterday, ${full}`;
  return full;
}

export function formatShortDate(dateStr: string): string {
  const d = routeDateToDate(dateStr);
  return format(d, 'EEE d MMM');
}

export function formatCaptureDate(d: Date = new Date()): string {
  return format(d, 'EEEE, d MMMM');
}

export function formatTimeInputValue(value: Date | string | number): string {
  return format(toDate(value), 'HH:mm');
}

export function applyTimeToDate(isoTimestamp: string, hhmm: string): Date {
  const base = new Date(isoTimestamp);
  const [hoursStr, minsStr] = hhmm.split(':');
  const hours = Number(hoursStr);
  const mins = Number(minsStr);
  const next = new Date(base);
  if (!Number.isNaN(hours) && !Number.isNaN(mins)) {
    next.setHours(hours, mins, 0, 0);
  }
  return next;
}
