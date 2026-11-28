import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dataAdapter } from '../data';
import type { Settings } from '../../types/moneta';

export const settingsKeys = {
  all: ['settings'] as const,
};

export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: () => dataAdapter.getSettings(),
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => dataAdapter.upsertSettings(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: settingsKeys.all });
      const prev = qc.getQueryData<Settings>(settingsKeys.all);
      if (prev) {
        qc.setQueryData<Settings>(settingsKeys.all, { ...prev, ...patch });
      }
      return { prev };
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(settingsKeys.all, ctx.prev);
    },
    onSuccess: (updated) => {
      qc.setQueryData(settingsKeys.all, updated);
    },
  });
}
