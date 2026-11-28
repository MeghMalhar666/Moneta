import { del, get, set } from 'idb-keyval';
import { create } from 'zustand';
import type { Draft, DraftPhoto } from '../../types/moneta';

const DRAFT_KEY = 'draft:current';
const CHANNEL_NAME = 'moneta-draft';

const emptyDraft: Draft = {
  text: '',
  startedAt: null,
  lastInputAt: null,
  photos: [],
  pendingTagIds: [],
};

let persistTimer: number | null = null;
let channel: BroadcastChannel | null = null;
const tabId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Math.random());

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

function schedulePersist(draft: Draft, broadcast = true): void {
  if (typeof window === 'undefined') return;
  if (persistTimer !== null) window.clearTimeout(persistTimer);

  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    const hasContent = draft.text.length > 0 || draft.photos.length > 0;
    if (!hasContent && draft.pendingTagIds.length === 0) {
      void del(DRAFT_KEY);
    } else {
      void set(DRAFT_KEY, draft);
    }
    if (broadcast) {
      try {
        getChannel()?.postMessage({ sender: tabId, type: 'SYNC_DRAFT' });
      } catch {
        // Ignore broadcast errors
      }
    }
  }, 300);
}

export async function flushDraftPersistNow(draft: Draft): Promise<void> {
  if (persistTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(persistTimer);
    persistTimer = null;
  }
  const hasContent = draft.text.length > 0 || draft.photos.length > 0;
  if (!hasContent && draft.pendingTagIds.length === 0) {
    await del(DRAFT_KEY);
  } else {
    await set(DRAFT_KEY, draft);
  }
  try {
    getChannel()?.postMessage({ sender: tabId, type: 'SYNC_DRAFT' });
  } catch {
    // Ignore
  }
}

interface DraftStore {
  draft: Draft;
  hydrated: boolean;
  restoredFromTime: number | null;
  hydrate: () => Promise<void>;
  setText: (text: string, now?: number) => void;
  addPhotos: (photos: DraftPhoto[], now?: number) => void;
  removePhoto: (id: string) => void;
  toggleTag: (tagId: string) => void;
  setPendingTagIds: (tagIds: string[]) => void;
  restoreSnapshot: (draft: Draft) => Promise<void>;
  clearDraft: () => Promise<void>;
  dismissRestoredBanner: () => void;
}

export const useDraftStore = create<DraftStore>((setState, getState) => ({
  draft: emptyDraft,
  hydrated: false,
  restoredFromTime: null,

  hydrate: async () => {
    if (getState().hydrated) return;
    const saved = await get<Draft>(DRAFT_KEY);
    if (saved && (saved.text.length > 0 || saved.photos.length > 0)) {
      setState({
        draft: saved,
        hydrated: true,
        restoredFromTime: saved.lastInputAt ?? saved.startedAt,
      });
    } else {
      setState({
        draft: saved ?? emptyDraft,
        hydrated: true,
        restoredFromTime: null,
      });
    }

    const ch = getChannel();
    if (ch) {
      ch.onmessage = async (event: MessageEvent<{ sender?: string; type?: string }>) => {
        if (event.data?.sender === tabId) return;
        const latest = await get<Draft>(DRAFT_KEY);
        setState({ draft: latest ?? emptyDraft });
      };
    }
  },

  setText: (text, now = Date.now()) => {
    const prev = getState().draft;
    const hasContent = text.length > 0 || prev.photos.length > 0;
    const next: Draft = {
      ...prev,
      text,
      startedAt: hasContent ? (prev.startedAt ?? now) : null,
      lastInputAt: hasContent ? now : null,
    };
    setState({ draft: next });
    schedulePersist(next);
  },

  addPhotos: (photos, now = Date.now()) => {
    const prev = getState().draft;
    const merged = [...prev.photos, ...photos].slice(0, 6);
    const next: Draft = {
      ...prev,
      photos: merged,
      startedAt: prev.startedAt ?? now,
      lastInputAt: now,
    };
    setState({ draft: next });
    void flushDraftPersistNow(next);
  },

  removePhoto: (id) => {
    const prev = getState().draft;
    const remaining = prev.photos.filter((p) => p.id !== id);
    const hasContent = prev.text.length > 0 || remaining.length > 0;
    const next: Draft = {
      ...prev,
      photos: remaining,
      startedAt: hasContent ? prev.startedAt : null,
      lastInputAt: hasContent ? Date.now() : null,
    };
    setState({ draft: next });
    void flushDraftPersistNow(next);
  },

  toggleTag: (tagId) => {
    const prev = getState().draft;
    const exists = prev.pendingTagIds.includes(tagId);
    const pendingTagIds = exists
      ? prev.pendingTagIds.filter((id) => id !== tagId)
      : [...prev.pendingTagIds, tagId];
    const next: Draft = { ...prev, pendingTagIds };
    setState({ draft: next });
    schedulePersist(next);
  },

  setPendingTagIds: (pendingTagIds) => {
    const next: Draft = { ...getState().draft, pendingTagIds };
    setState({ draft: next });
    schedulePersist(next);
  },

  restoreSnapshot: async (snapshot) => {
    setState({ draft: snapshot, restoredFromTime: null });
    await flushDraftPersistNow(snapshot);
  },

  clearDraft: async () => {
    setState({ draft: emptyDraft, restoredFromTime: null });
    if (persistTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(persistTimer);
      persistTimer = null;
    }
    await del(DRAFT_KEY);
    try {
      getChannel()?.postMessage({ sender: tabId, type: 'SYNC_DRAFT' });
    } catch {
      // Ignore
    }
  },

  dismissRestoredBanner: () => {
    setState({ restoredFromTime: null });
  },
}));
