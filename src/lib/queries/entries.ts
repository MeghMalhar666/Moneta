import { useQuery } from '@tanstack/react-query';
import { dataAdapter } from '../data';
import { useOutboxStore } from '../outbox';

export const entryKeys = {
  all: ['entries'] as const,
  day: (date: string) => ['entries', 'day', date] as const,
  days: (from: string, to: string) => ['entries', 'days', from, to] as const,
  search: (q: string, tagId?: string, from?: string, to?: string) =>
    ['entries', 'search', q, tagId ?? '', from ?? '', to ?? ''] as const,
  byTag: (tagId: string, from?: string, to?: string) =>
    ['entries', 'tag', tagId, from ?? '', to ?? ''] as const,
  recent: ['entries', 'recent'] as const,
};

export function useEntriesByDate(date: string) {
  const pendingIds = useOutboxStore((s) => s.pendingEntryIds);
  return useQuery({
    queryKey: entryKeys.day(date),
    queryFn: () => dataAdapter.getEntriesByDate(date),
    select: (entries) =>
      entries.map((e) => ({
        ...e,
        pendingSync: e.pendingSync || pendingIds.has(e.id),
      })),
  });
}

export function useEntryDays(from: string, to: string) {
  return useQuery({
    queryKey: entryKeys.days(from, to),
    queryFn: () => dataAdapter.getEntryDays(from, to),
  });
}

export function useSearchEntries(params: {
  q: string;
  tagId?: string;
  from?: string;
  to?: string;
}) {
  return useQuery({
    queryKey: entryKeys.search(params.q, params.tagId, params.from, params.to),
    queryFn: () => dataAdapter.searchEntries(params),
  });
}

export function useEntriesByTag(tagId: string, params?: { from?: string; to?: string }) {
  return useQuery({
    queryKey: entryKeys.byTag(tagId, params?.from, params?.to),
    queryFn: () => dataAdapter.getEntriesByTag(tagId, params),
    enabled: Boolean(tagId),
  });
}

export function useRecentEntries(limit = 30) {
  return useQuery({
    queryKey: entryKeys.recent,
    queryFn: () => dataAdapter.getRecentEntries(limit),
  });
}
