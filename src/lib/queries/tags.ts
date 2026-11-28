import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dataAdapter } from '../data';
import { enqueueOutbox } from '../outbox';
import type { Tag } from '../../types/moneta';
import { entryKeys } from './entries';

export const tagKeys = {
  all: ['tags'] as const,
};

export function useTags() {
  return useQuery({
    queryKey: tagKeys.all,
    queryFn: () => dataAdapter.getTags(),
  });
}

export function useCreateTag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tag: { id: string; name: string; color: string }) => {
      const created = await dataAdapter.createTag(tag);
      if (dataAdapter.mode === 'supabase') {
        await enqueueOutbox({ kind: 'create_tag', payload: created as unknown as Record<string, unknown> });
      }
      return created;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tagKeys.all });
    },
  });
}

export function useUpdateTag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: { name?: string; color?: string } }) => {
      const updated = await dataAdapter.updateTag(id, patch);
      if (dataAdapter.mode === 'supabase') {
        await enqueueOutbox({ kind: 'update_tag', payload: { id, patch } });
      }
      return updated;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tagKeys.all });
      void qc.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}

export function useDeleteTag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const entryIds = await dataAdapter.getEntryIdsForTag(id);
      await dataAdapter.deleteTag(id);
      if (dataAdapter.mode === 'supabase') {
        await enqueueOutbox({ kind: 'delete_tag', payload: { id } });
      }
      return { entryIds };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tagKeys.all });
      void qc.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}

export function useRestoreTag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ tag, entryIds }: { tag: Tag; entryIds: string[] }) => {
      await dataAdapter.restoreTag(tag, entryIds);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tagKeys.all });
      void qc.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}

export function useMergeTags() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ fromId, toId }: { fromId: string; toId: string }) => {
      await dataAdapter.mergeTags(fromId, toId);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tagKeys.all });
      void qc.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}
