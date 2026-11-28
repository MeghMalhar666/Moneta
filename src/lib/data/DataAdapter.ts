import type {
  Entry,
  EntryPhoto,
  NodeEntryLink,
  Palace,
  PalaceEdge,
  PalaceNode,
  Settings,
  Tag,
  TagWithCount,
} from '../../types/moneta';

export interface AuthUser {
  id: string;
  email: string | null;
  isAnonymous: boolean;
}

export interface PhotoUploadInput {
  id: string;
  storage_path: string;
  blob: Blob;
  width: number | null;
  height: number | null;
}

export interface CreateEntryInput {
  id: string;
  text: string;
  started_at: string;
  saved_at: string;
  entry_date: string;
  tagIds: string[];
  newTags: Array<{ id: string; name: string; color: string }>;
  photos: PhotoUploadInput[];
}

export interface UpdateEntryInput {
  id: string;
  text: string;
  started_at: string;
  edited_at: string;
  entry_date: string;
  tagIds: string[];
  removedPhotoIds: string[];
  addedPhotos: PhotoUploadInput[];
}

export interface PalaceDetail {
  palace: Palace;
  nodes: PalaceNode[];
  edges: PalaceEdge[];
  links: NodeEntryLink[];
}

export interface DemoSeedPayload {
  tags: Array<{ id: string; name: string; color: string }>;
  entries: Array<{
    id: string;
    text: string;
    started_at: string;
    saved_at: string;
    entry_date: string;
    tagIds: string[];
  }>;
  palace: {
    id: string;
    name: string;
    description: string | null;
    nodes: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
    edges: Array<Omit<PalaceEdge, 'user_id'>>;
    links: Array<{ node_id: string; entry_id: string }>;
  };
}

export interface DataAdapter {
  readonly mode: 'local' | 'supabase';
  getCurrentUser(): Promise<AuthUser | null>;
  ensureSession(): Promise<{ user: AuthUser | null; error?: string }>;
  upgradeEmail(email: string): Promise<{ error?: string }>;
  signOut(): Promise<void>;

  getEntriesByDate(date: string): Promise<Entry[]>;
  getEntryDays(from: string, to: string): Promise<string[]>;
  searchEntries(params: {
    q: string;
    tagId?: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<Entry[]>;
  getEntriesByTag(tagId: string, params?: { from?: string; to?: string }): Promise<Entry[]>;
  getRecentEntries(limit?: number): Promise<Entry[]>;

  createEntry(input: CreateEntryInput): Promise<Entry>;
  updateEntry(input: UpdateEntryInput): Promise<Entry>;
  softDeleteEntry(id: string, deletedAt: string): Promise<void>;
  restoreEntry(id: string): Promise<void>;
  purgeEntry(id: string): Promise<void>;
  purgeStaleDeletedEntries(olderThanMs: number): Promise<void>;

  getPhotoUrls(photos: EntryPhoto[]): Promise<Record<string, string>>;

  getTags(): Promise<TagWithCount[]>;
  getEntryIdsForTag(tagId: string): Promise<string[]>;
  createTag(tag: { id: string; name: string; color: string }): Promise<Tag>;
  updateTag(id: string, patch: { name?: string; color?: string }): Promise<Tag>;
  deleteTag(id: string): Promise<void>;
  restoreTag(tag: Tag, entryIds: string[]): Promise<void>;
  mergeTags(fromId: string, toId: string): Promise<void>;

  getPalaces(): Promise<Palace[]>;
  getPalace(id: string): Promise<PalaceDetail | null>;
  createPalace(input: {
    palace: { id: string; name: string; description: string | null };
    nodes?: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
    edges?: Array<Omit<PalaceEdge, 'user_id'>>;
  }): Promise<Palace>;
  updatePalace(id: string, patch: { name?: string; description?: string | null }): Promise<Palace>;
  deletePalace(id: string): Promise<void>;
  restorePalace(snapshot: PalaceDetail): Promise<void>;

  upsertNode(node: Omit<PalaceNode, 'user_id' | 'linked_entry_count'>): Promise<PalaceNode>;
  deleteNode(nodeId: string): Promise<void>;
  restoreNode(snapshot: {
    node: PalaceNode;
    edges: PalaceEdge[];
    links: NodeEntryLink[];
  }): Promise<void>;
  createEdge(edge: Omit<PalaceEdge, 'user_id'>): Promise<PalaceEdge>;
  deleteEdge(edgeId: string): Promise<void>;
  linkEntryToNode(nodeId: string, entryId: string): Promise<void>;
  unlinkEntryFromNode(nodeId: string, entryId: string): Promise<void>;

  getSettings(): Promise<Settings>;
  upsertSettings(patch: Partial<Settings>): Promise<Settings>;

  replaceAllWithDemoData(seed: DemoSeedPayload): Promise<void>;
}
