export type TextSize = 'normal' | 'large' | 'xlarge';

export interface EntryPhoto {
  id: string;
  entry_id: string;
  user_id: string;
  storage_path: string;
  local_blob?: Blob;
  width: number | null;
  height: number | null;
  created_at: string;
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface TagWithCount extends Tag {
  entry_count: number;
}

export interface Entry {
  id: string;
  user_id: string;
  text: string;
  started_at: string;
  saved_at: string;
  edited_at: string | null;
  entry_date: string;
  deleted_at: string | null;
  tags: Tag[];
  photos: EntryPhoto[];
  pendingSync?: boolean;
}

export interface Palace {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  node_count?: number;
}

export interface PalaceNode {
  id: string;
  palace_id: string;
  user_id: string;
  label: string;
  note: string;
  x: number;
  y: number;
  color: string | null;
  sequence: number | null;
  linked_entry_count?: number;
}

export interface PalaceEdge {
  id: string;
  palace_id: string;
  user_id: string;
  source_node_id: string;
  target_node_id: string;
}

export interface NodeEntryLink {
  node_id: string;
  entry_id: string;
  user_id: string;
  entry?: Entry;
}

export interface DraftPhoto {
  id: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface Draft {
  text: string;
  startedAt: number | null;
  lastInputAt: number | null;
  photos: DraftPhoto[];
  pendingTagIds: string[];
}

export interface Settings {
  user_id: string;
  reminder_enabled: boolean;
  reminder_delay_seconds: number;
  reminder_interval_seconds: number;
  reminder_max_repeats: number;
  vibration_enabled: boolean;
  sound_enabled: boolean;
  text_size: TextSize;
  onboarding_done: boolean;
  timezone: string | null;
}

export type OutboxKind =
  | 'create_entry'
  | 'update_entry'
  | 'soft_delete_entry'
  | 'restore_entry'
  | 'purge_entry'
  | 'create_tag'
  | 'update_tag'
  | 'delete_tag'
  | 'merge_tags'
  | 'create_palace'
  | 'update_palace'
  | 'delete_palace'
  | 'upsert_node'
  | 'delete_node'
  | 'restore_node'
  | 'create_edge'
  | 'delete_edge'
  | 'link_entry'
  | 'unlink_entry'
  | 'update_settings';

export interface OutboxPhotoPayload {
  id: string;
  storage_path: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface OutboxItem {
  id: string;
  kind: OutboxKind;
  payload: Record<string, unknown>;
  photoBlobs?: OutboxPhotoPayload[];
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
  createdAt: number;
}
