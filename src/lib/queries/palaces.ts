import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dataAdapter, type PalaceDetail } from '../data';
import type { NodeEntryLink, PalaceEdge, PalaceNode } from '../../types/moneta';

export const palaceKeys = {
  all: ['palaces'] as const,
  detail: (id: string) => ['palaces', id] as const,
};

export function usePalaces() {
  return useQuery({
    queryKey: palaceKeys.all,
    queryFn: () => dataAdapter.getPalaces(),
  });
}

export function usePalace(id: string) {
  return useQuery({
    queryKey: palaceKeys.detail(id),
    queryFn: () => dataAdapter.getPalace(id),
    enabled: Boolean(id),
  });
}

export function useCreatePalace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof dataAdapter.createPalace>[0]) =>
      dataAdapter.createPalace(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useDeletePalace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dataAdapter.deletePalace(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useRestorePalace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (snapshot: PalaceDetail) => dataAdapter.restorePalace(snapshot),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useUpsertNode(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (node: Omit<PalaceNode, 'user_id' | 'linked_entry_count'>) =>
      dataAdapter.upsertNode(node),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useDeleteNode(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nodeId: string) => dataAdapter.deleteNode(nodeId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useRestoreNode(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (snapshot: {
      node: PalaceNode;
      edges: PalaceEdge[];
      links: NodeEntryLink[];
    }) => dataAdapter.restoreNode(snapshot),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
      void qc.invalidateQueries({ queryKey: palaceKeys.all });
    },
  });
}

export function useCreateEdge(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (edge: Omit<PalaceEdge, 'user_id'>) => dataAdapter.createEdge(edge),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
    },
  });
}

export function useDeleteEdge(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (edgeId: string) => dataAdapter.deleteEdge(edgeId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
    },
  });
}

export function useLinkEntryToNode(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nodeId, entryId }: { nodeId: string; entryId: string }) =>
      dataAdapter.linkEntryToNode(nodeId, entryId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
    },
  });
}

export function useUnlinkEntryFromNode(palaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nodeId, entryId }: { nodeId: string; entryId: string }) =>
      dataAdapter.unlinkEntryFromNode(nodeId, entryId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: palaceKeys.detail(palaceId) });
    },
  });
}
