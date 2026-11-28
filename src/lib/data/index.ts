import { isSupabaseConfigured } from '../supabase';
import type { DataAdapter } from './DataAdapter';
import { LocalAdapter } from './localAdapter';
import { SupabaseAdapter } from './supabaseAdapter';

export type { DataAdapter } from './DataAdapter';
export type {
  AuthUser,
  CreateEntryInput,
  DemoSeedPayload,
  PalaceDetail,
  PhotoUploadInput,
  UpdateEntryInput,
} from './DataAdapter';

export const localAdapter = new LocalAdapter();
export const supabaseAdapter = new SupabaseAdapter();

export const dataAdapter: DataAdapter = isSupabaseConfigured
  ? supabaseAdapter
  : localAdapter;
