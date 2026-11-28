import type { QueryClient } from '@tanstack/react-query';
import { showToast } from '../../components/Toast';
import { dataAdapter } from '../../lib/data';
import { formatTime, localDate } from '../../lib/dates';
import { uuid } from '../../lib/ids';
import { cancelPendingCreateEntry, enqueueOutbox } from '../../lib/outbox';
import { nextTagColor } from '../../lib/palette';
import { entryKeys } from '../../lib/queries/entries';
import { tagKeys } from '../../lib/queries/tags';
import type { Draft, Entry, EntryPhoto, Tag, TagWithCount } from '../../types/moneta';
import { parseVoiceTags } from './parseVoiceTags';
import { useDraftStore } from './useDraft';
import { useReminderStore } from './useReminder';

export interface SaveEntryResult {
  status: 'saved' | 'empty' | 'rejected_tag_only';
  entry?: Entry;
}

export async function saveCurrentDraft(params: {
  rawTextFromRef?: string;
  queryClient: QueryClient;
  existingTags: TagWithCount[];
  onAfterSave?: () => void;
}): Promise<SaveEntryResult> {
  const { queryClient, existingTags, onAfterSave } = params;
  const draftState = useDraftStore.getState();
  const draft: Draft = draftState.draft;
  const rawText = params.rawTextFromRef !== undefined ? params.rawTextFromRef : draft.text;
  const trimmedText = rawText.trimEnd();

  if (trimmedText.length === 0 && draft.photos.length === 0) {
    return { status: 'empty' };
  }

  const parsed = parseVoiceTags(trimmedText, existingTags);
  if (parsed.hasCommand && parsed.text.trim().length === 0 && draft.photos.length === 0) {
    showToast({ message: 'Say what to remember before the tag.' });
    return { status: 'rejected_tag_only' };
  }

  const nowMs = Date.now();
  const startedAtMs = draft.startedAt ?? nowMs;
  const startedAtIso = new Date(startedAtMs).toISOString();
  const savedAtIso = new Date(nowMs).toISOString();
  const entryDate = localDate(startedAtIso);
  const entryId = uuid();

  const user = await dataAdapter.getCurrentUser();
  const userId = user?.id ?? '00000000-0000-4000-8000-000000000001';

  const newTagsToCreate = parsed.newTagNames.map((name, idx) => ({
    id: uuid(),
    name,
    color: nextTagColor(existingTags.length + idx),
  }));

  const selectedTagIds = Array.from(
    new Set([...draft.pendingTagIds, ...parsed.matchedTagIds])
  );

  const existingTagMap = new Map(existingTags.map((t) => [t.id, t]));
  const optimisticTags: Tag[] = [
    ...selectedTagIds
      .map((id) => existingTagMap.get(id))
      .filter((t): t is TagWithCount => Boolean(t)),
    ...newTagsToCreate.map((nt) => ({
      id: nt.id,
      user_id: userId,
      name: nt.name,
      color: nt.color,
      created_at: savedAtIso,
    })),
  ];

  const optimisticPhotos: EntryPhoto[] = draft.photos.map((p) => ({
    id: p.id,
    entry_id: entryId,
    user_id: userId,
    storage_path: `${userId}/${entryId}/${p.id}.jpg`,
    local_blob: p.blob,
    width: p.width,
    height: p.height,
    created_at: savedAtIso,
  }));

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const optimisticEntry: Entry = {
    id: entryId,
    user_id: userId,
    text: parsed.text,
    started_at: startedAtIso,
    saved_at: savedAtIso,
    edited_at: null,
    entry_date: entryDate,
    deleted_at: null,
    tags: optimisticTags,
    photos: optimisticPhotos,
    pendingSync: dataAdapter.mode === 'supabase' || isOffline,
  };

  // Snapshot for Undo
  const draftSnapshot: Draft = {
    text: rawText,
    startedAt: startedAtMs,
    lastInputAt: nowMs,
    photos: draft.photos.slice(),
    pendingTagIds: draft.pendingTagIds.slice(),
  };

  // Optimistic update to day cache
  queryClient.setQueryData<Entry[]>(entryKeys.day(entryDate), (old = []) =>
    [...old, optimisticEntry].sort((a, b) => a.started_at.localeCompare(b.started_at))
  );

  // Clear draft and cancel reminder immediately so the capture box is ready within < 100ms
  await draftState.clearDraft();
  useReminderStore.getState().dispatch({ type: 'SAVE' }, nowMs);
  onAfterSave?.();

  // Persist locally first (localAdapter writes directly to Dexie; outbox queues remote/offline sync)
  const photoPayloads = draftSnapshot.photos.map((p) => ({
    id: p.id,
    storage_path: `${userId}/${entryId}/${p.id}.jpg`,
    blob: p.blob,
    width: p.width,
    height: p.height,
  }));

  if (dataAdapter.mode === 'local') {
    await dataAdapter.createEntry({
      id: entryId,
      text: parsed.text,
      started_at: startedAtIso,
      saved_at: savedAtIso,
      entry_date: entryDate,
      tagIds: selectedTagIds,
      newTags: newTagsToCreate,
      photos: photoPayloads,
    });
    if (isOffline) {
      await enqueueOutbox({
        kind: 'create_entry',
        payload: {
          id: entryId,
          text: parsed.text,
          started_at: startedAtIso,
          saved_at: savedAtIso,
          entry_date: entryDate,
          tagIds: selectedTagIds,
          newTags: newTagsToCreate,
        },
        photoBlobs: photoPayloads,
      });
    }
  } else {
    await enqueueOutbox({
      kind: 'create_entry',
      payload: {
        id: entryId,
        text: parsed.text,
        started_at: startedAtIso,
        saved_at: savedAtIso,
        entry_date: entryDate,
        tagIds: selectedTagIds,
        newTags: newTagsToCreate,
      },
      photoBlobs: photoPayloads,
    });
  }

  void queryClient.invalidateQueries({ queryKey: entryKeys.all });
  void queryClient.invalidateQueries({ queryKey: tagKeys.all });

  const timeLabel = formatTime(startedAtIso);
  const tagNamesLabel = optimisticTags.map((t) => t.name).join(', ');
  let toastMessage = `Saved ${timeLabel}`;
  if (newTagsToCreate.length > 0) {
    toastMessage = `${toastMessage} · New tag: ${newTagsToCreate.map((t) => t.name).join(', ')}`;
  } else if (tagNamesLabel) {
    toastMessage = `${toastMessage} · tagged ${tagNamesLabel}`;
  }

  showToast({
    message: toastMessage,
    actionLabel: 'Undo',
    durationMs: 8_000,
    onAction: async () => {
      // Remove from outbox if not yet delivered, otherwise purge entry + photos
      await cancelPendingCreateEntry(entryId);
      await dataAdapter.purgeEntry(entryId);
      for (const nt of newTagsToCreate) {
        await dataAdapter.deleteTag(nt.id);
      }
      queryClient.setQueryData<Entry[]>(entryKeys.day(entryDate), (old = []) =>
        old.filter((e) => e.id !== entryId)
      );
      void queryClient.invalidateQueries({ queryKey: entryKeys.all });
      void queryClient.invalidateQueries({ queryKey: tagKeys.all });
      await useDraftStore.getState().restoreSnapshot(draftSnapshot);
      onAfterSave?.();
    },
  });

  return { status: 'saved', entry: optimisticEntry };
}
