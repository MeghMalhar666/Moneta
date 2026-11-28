import type { SupabaseClient } from '@supabase/supabase-js';
import { escapeLike } from '../escapeLike';
import { supabase } from '../supabase';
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
import type {
  AuthUser,
  CreateEntryInput,
  DataAdapter,
  DemoSeedPayload,
  PalaceDetail,
  UpdateEntryInput,
} from './DataAdapter';

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }
  return supabase;
}

interface RawEntryRow {
  id: string;
  user_id: string;
  text: string;
  started_at: string;
  saved_at: string;
  edited_at: string | null;
  entry_date: string;
  deleted_at: string | null;
  entry_tags?: Array<{ tags: Tag | null }>;
  entry_photos?: EntryPhoto[];
}

function mapRawEntry(row: RawEntryRow): Entry {
  const tags = (row.entry_tags ?? [])
    .map((et) => et.tags)
    .filter((t): t is Tag => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
  const photos = (row.entry_photos ?? []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  return {
    id: row.id,
    user_id: row.user_id,
    text: row.text,
    started_at: row.started_at,
    saved_at: row.saved_at,
    edited_at: row.edited_at,
    entry_date: row.entry_date,
    deleted_at: row.deleted_at,
    tags,
    photos,
  };
}

const ENTRY_SELECT = `
  id, user_id, text, started_at, saved_at, edited_at, entry_date, deleted_at,
  entry_tags ( tags ( id, user_id, name, color, created_at ) ),
  entry_photos ( id, entry_id, user_id, storage_path, width, height, created_at )
`;

export class SupabaseAdapter implements DataAdapter {
  readonly mode = 'supabase' as const;

  async getCurrentUser(): Promise<AuthUser | null> {
    const client = getClient();
    const { data } = await client.auth.getUser();
    if (!data.user) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      isAnonymous: Boolean(data.user.is_anonymous),
    };
  }

  async ensureSession(): Promise<{ user: AuthUser | null; error?: string }> {
    const client = getClient();
    const existing = await client.auth.getSession();
    if (existing.data.session?.user) {
      const u = existing.data.session.user;
      return {
        user: { id: u.id, email: u.email ?? null, isAnonymous: Boolean(u.is_anonymous) },
      };
    }

    const demoEmail = import.meta.env.VITE_DEMO_EMAIL as string | undefined;
    const demoPassword = import.meta.env.VITE_DEMO_PASSWORD as string | undefined;
    if (import.meta.env.VITE_DEMO === '1' && demoEmail && demoPassword) {
      const { data, error } = await client.auth.signInWithPassword({
        email: demoEmail,
        password: demoPassword,
      });
      if (error) return { user: null, error: error.message };
      if (data.user) {
        return {
          user: {
            id: data.user.id,
            email: data.user.email ?? null,
            isAnonymous: Boolean(data.user.is_anonymous),
          },
        };
      }
    }

    const { data, error } = await client.auth.signInAnonymously();
    if (error) return { user: null, error: error.message };
    if (!data.user) return { user: null, error: 'Unable to sign in' };
    return {
      user: { id: data.user.id, email: data.user.email ?? null, isAnonymous: true },
    };
  }

  async upgradeEmail(email: string): Promise<{ error?: string }> {
    const client = getClient();
    const { error } = await client.auth.updateUser({ email });
    return error ? { error: error.message } : {};
  }

  async signOut(): Promise<void> {
    const client = getClient();
    await client.auth.signOut();
  }

  async getEntriesByDate(date: string): Promise<Entry[]> {
    const client = getClient();
    const { data, error } = await client
      .from('entries')
      .select(ENTRY_SELECT)
      .eq('entry_date', date)
      .is('deleted_at', null)
      .order('started_at', { ascending: true });
    if (error) throw error;
    return (data as unknown as RawEntryRow[]).map(mapRawEntry);
  }

  async getEntryDays(from: string, to: string): Promise<string[]> {
    const client = getClient();
    const { data, error } = await client.rpc('entry_days', { p_from: from, p_to: to });
    if (error) throw error;
    return (data as string[]) ?? [];
  }

  async searchEntries(params: {
    q: string;
    tagId?: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<Entry[]> {
    const client = getClient();
    let allowedEntryIds: string[] | null = null;
    if (params.tagId) {
      const { data: tagRows, error: tagErr } = await client
        .from('entry_tags')
        .select('entry_id')
        .eq('tag_id', params.tagId);
      if (tagErr) throw tagErr;
      allowedEntryIds = (tagRows ?? []).map((r) => r.entry_id as string);
      if (allowedEntryIds.length === 0) return [];
    }

    let query = client
      .from('entries')
      .select(ENTRY_SELECT)
      .is('deleted_at', null)
      .order('started_at', { ascending: false })
      .limit(params.limit ?? 50);

    const trimmed = params.q.trim();
    if (trimmed) {
      query = query.ilike('text', `%${escapeLike(trimmed)}%`);
    }
    if (params.from) query = query.gte('entry_date', params.from);
    if (params.to) query = query.lte('entry_date', params.to);
    if (allowedEntryIds) query = query.in('id', allowedEntryIds);

    const { data, error } = await query;
    if (error) throw error;
    return (data as unknown as RawEntryRow[]).map(mapRawEntry);
  }

  async getEntriesByTag(tagId: string, params?: { from?: string; to?: string }): Promise<Entry[]> {
    const client = getClient();
    const { data: linkRows, error: linkErr } = await client
      .from('entry_tags')
      .select('entry_id')
      .eq('tag_id', tagId);
    if (linkErr) throw linkErr;
    const ids = (linkRows ?? []).map((l) => l.entry_id as string);
    if (ids.length === 0) return [];

    let query = client
      .from('entries')
      .select(ENTRY_SELECT)
      .in('id', ids)
      .is('deleted_at', null)
      .order('started_at', { ascending: false });
    if (params?.from) query = query.gte('entry_date', params.from);
    if (params?.to) query = query.lte('entry_date', params.to);

    const { data, error } = await query;
    if (error) throw error;
    return (data as unknown as RawEntryRow[]).map(mapRawEntry);
  }

  async getRecentEntries(limit = 30): Promise<Entry[]> {
    const client = getClient();
    const { data, error } = await client
      .from('entries')
      .select(ENTRY_SELECT)
      .is('deleted_at', null)
      .order('started_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as unknown as RawEntryRow[]).map(mapRawEntry);
  }

  async createEntry(input: CreateEntryInput): Promise<Entry> {
    const client = getClient();
    const user = await this.getCurrentUser();
    if (!user) throw new Error('Not signed in');

    // Upload photos first so paths exist in storage
    for (const photo of input.photos) {
      const path = `${user.id}/${input.id}/${photo.id}.jpg`;
      const { error: uploadErr } = await client.storage
        .from('entry-photos')
        .upload(path, photo.blob, { contentType: 'image/jpeg', upsert: true });
      if (uploadErr) throw uploadErr;
    }

    const { error: entryErr } = await client.from('entries').upsert(
      {
        id: input.id,
        user_id: user.id,
        text: input.text,
        started_at: input.started_at,
        saved_at: input.saved_at,
        entry_date: input.entry_date,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (entryErr) throw entryErr;

    const resolvedTagIds = [...input.tagIds];
    for (const nt of input.newTags) {
      const { data: existing } = await client
        .from('tags')
        .select('id')
        .ilike('name', nt.name)
        .maybeSingle();
      if (existing) {
        resolvedTagIds.push(existing.id as string);
      } else {
        const { error: tagErr } = await client.from('tags').upsert(
          { id: nt.id, user_id: user.id, name: nt.name, color: nt.color },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (tagErr) throw tagErr;
        resolvedTagIds.push(nt.id);
      }
    }

    if (resolvedTagIds.length > 0) {
      const rows = Array.from(new Set(resolvedTagIds)).map((tag_id) => ({
        entry_id: input.id,
        tag_id,
        user_id: user.id,
      }));
      const { error: linkErr } = await client
        .from('entry_tags')
        .upsert(rows, { onConflict: 'entry_id,tag_id', ignoreDuplicates: true });
      if (linkErr) throw linkErr;
    }

    if (input.photos.length > 0) {
      const photoRows = input.photos.map((p) => ({
        id: p.id,
        entry_id: input.id,
        user_id: user.id,
        storage_path: `${user.id}/${input.id}/${p.id}.jpg`,
        width: p.width,
        height: p.height,
      }));
      const { error: photoErr } = await client
        .from('entry_photos')
        .upsert(photoRows, { onConflict: 'id', ignoreDuplicates: true });
      if (photoErr) throw photoErr;
    }

    const { data, error } = await client
      .from('entries')
      .select(ENTRY_SELECT)
      .eq('id', input.id)
      .single();
    if (error) throw error;
    return mapRawEntry(data as unknown as RawEntryRow);
  }

  async updateEntry(input: UpdateEntryInput): Promise<Entry> {
    const client = getClient();
    const user = await this.getCurrentUser();
    if (!user) throw new Error('Not signed in');

    const { error: updErr } = await client
      .from('entries')
      .update({
        text: input.text,
        started_at: input.started_at,
        edited_at: input.edited_at,
        entry_date: input.entry_date,
      })
      .eq('id', input.id);
    if (updErr) throw updErr;

    await client.from('entry_tags').delete().eq('entry_id', input.id);
    if (input.tagIds.length > 0) {
      const rows = Array.from(new Set(input.tagIds)).map((tag_id) => ({
        entry_id: input.id,
        tag_id,
        user_id: user.id,
      }));
      const { error: linkErr } = await client.from('entry_tags').insert(rows);
      if (linkErr) throw linkErr;
    }

    if (input.removedPhotoIds.length > 0) {
      const { data: toDelete } = await client
        .from('entry_photos')
        .select('storage_path')
        .in('id', input.removedPhotoIds);
      const paths = (toDelete ?? []).map((r) => r.storage_path as string);
      if (paths.length > 0) {
        await client.storage.from('entry-photos').remove(paths);
      }
      await client.from('entry_photos').delete().in('id', input.removedPhotoIds);
    }

    for (const photo of input.addedPhotos) {
      const path = `${user.id}/${input.id}/${photo.id}.jpg`;
      const { error: uploadErr } = await client.storage
        .from('entry-photos')
        .upload(path, photo.blob, { contentType: 'image/jpeg', upsert: true });
      if (uploadErr) throw uploadErr;
      const { error: rowErr } = await client.from('entry_photos').upsert(
        {
          id: photo.id,
          entry_id: input.id,
          user_id: user.id,
          storage_path: path,
          width: photo.width,
          height: photo.height,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if (rowErr) throw rowErr;
    }

    const { data, error } = await client
      .from('entries')
      .select(ENTRY_SELECT)
      .eq('id', input.id)
      .single();
    if (error) throw error;
    return mapRawEntry(data as unknown as RawEntryRow);
  }

  async softDeleteEntry(id: string, deletedAt: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('entries').update({ deleted_at: deletedAt }).eq('id', id);
    if (error) throw error;
  }

  async restoreEntry(id: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('entries').update({ deleted_at: null }).eq('id', id);
    if (error) throw error;
  }

  async purgeEntry(id: string): Promise<void> {
    const client = getClient();
    const { data: photos } = await client
      .from('entry_photos')
      .select('storage_path')
      .eq('entry_id', id);
    const paths = (photos ?? []).map((p) => p.storage_path as string);
    if (paths.length > 0) {
      await client.storage.from('entry-photos').remove(paths);
    }
    const { error } = await client.from('entries').delete().eq('id', id);
    if (error) throw error;
  }

  async purgeStaleDeletedEntries(olderThanMs: number): Promise<void> {
    const client = getClient();
    const cutoff = new Date(Date.now() - olderThanMs).toISOString();
    const { data } = await client
      .from('entries')
      .select('id')
      .not('deleted_at', 'is', null)
      .lt('deleted_at', cutoff);
    for (const row of data ?? []) {
      await this.purgeEntry(row.id as string);
    }
  }

  async getPhotoUrls(photos: EntryPhoto[]): Promise<Record<string, string>> {
    if (photos.length === 0) return {};
    const client = getClient();
    const paths = photos.map((p) => p.storage_path);
    const { data, error } = await client.storage.from('entry-photos').createSignedUrls(paths, 3600);
    if (error || !data) return {};
    const out: Record<string, string> = {};
    photos.forEach((p, idx) => {
      const signed = data[idx]?.signedUrl;
      if (signed) out[p.id] = signed;
    });
    return out;
  }

  async getTags(): Promise<TagWithCount[]> {
    const client = getClient();
    const { data, error } = await client.from('tag_counts').select('*');
    if (error) throw error;
    const tags = (data ?? []) as Array<{ id: string; name: string; color: string; entry_count: number }>;
    return tags
      .map((t) => ({
        id: t.id,
        user_id: '',
        name: t.name,
        color: t.color,
        created_at: '',
        entry_count: Number(t.entry_count ?? 0),
      }))
      .sort((a, b) => b.entry_count - a.entry_count || a.name.localeCompare(b.name));
  }

  async getEntryIdsForTag(tagId: string): Promise<string[]> {
    const client = getClient();
    const { data, error } = await client.from('entry_tags').select('entry_id').eq('tag_id', tagId);
    if (error) throw error;
    return (data ?? []).map((r) => r.entry_id as string);
  }

  async createTag(tag: { id: string; name: string; color: string }): Promise<Tag> {
    const client = getClient();
    const { data: existing } = await client
      .from('tags')
      .select('*')
      .ilike('name', tag.name)
      .maybeSingle();
    if (existing) return existing as Tag;

    const { data, error } = await client
      .from('tags')
      .upsert({ id: tag.id, name: tag.name, color: tag.color }, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    return data as Tag;
  }

  async updateTag(id: string, patch: { name?: string; color?: string }): Promise<Tag> {
    const client = getClient();
    const { data, error } = await client.from('tags').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    return data as Tag;
  }

  async deleteTag(id: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('tags').delete().eq('id', id);
    if (error) throw error;
  }

  async restoreTag(tag: Tag, entryIds: string[]): Promise<void> {
    const client = getClient();
    await client.from('tags').upsert({ id: tag.id, name: tag.name, color: tag.color }, { onConflict: 'id' });
    if (entryIds.length > 0) {
      await client.from('entry_tags').upsert(
        entryIds.map((entry_id) => ({ entry_id, tag_id: tag.id })),
        { onConflict: 'entry_id,tag_id', ignoreDuplicates: true }
      );
    }
  }

  async mergeTags(fromId: string, toId: string): Promise<void> {
    const client = getClient();
    const { error } = await client.rpc('merge_tags', { p_from: fromId, p_to: toId });
    if (error) throw error;
  }

  async getPalaces(): Promise<Palace[]> {
    const client = getClient();
    const { data, error } = await client
      .from('palaces')
      .select('*, palace_nodes(count)')
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((p: Record<string, unknown>) => {
      const countArr = p.palace_nodes as Array<{ count: number }> | undefined;
      return {
        id: p.id as string,
        user_id: p.user_id as string,
        name: p.name as string,
        description: (p.description as string | null) ?? null,
        created_at: p.created_at as string,
        updated_at: p.updated_at as string,
        node_count: countArr?.[0]?.count ?? 0,
      };
    });
  }

  async getPalace(id: string): Promise<PalaceDetail | null> {
    const client = getClient();
    const { data: palace, error: pErr } = await client
      .from('palaces')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (pErr) throw pErr;
    if (!palace) return null;

    const [{ data: nodes }, { data: edges }] = await Promise.all([
      client.from('palace_nodes').select('*').eq('palace_id', id).order('sequence', { ascending: true }),
      client.from('palace_edges').select('*').eq('palace_id', id),
    ]);
    const nodeList = (nodes ?? []) as PalaceNode[];
    const nodeIds = nodeList.map((n) => n.id);

    let links: NodeEntryLink[] = [];
    if (nodeIds.length > 0) {
      const { data: rawLinks } = await client
        .from('node_entry_links')
        .select('node_id, entry_id, user_id')
        .in('node_id', nodeIds);
      const entryIds = Array.from(new Set((rawLinks ?? []).map((l) => l.entry_id as string)));
      if (entryIds.length > 0) {
        const { data: entryRows } = await client
          .from('entries')
          .select(ENTRY_SELECT)
          .in('id', entryIds)
          .is('deleted_at', null);
        const entryMap = new Map(
          ((entryRows ?? []) as unknown as RawEntryRow[]).map((r) => [r.id, mapRawEntry(r)])
        );
        links = (rawLinks ?? [])
          .map((l) => ({
            node_id: l.node_id as string,
            entry_id: l.entry_id as string,
            user_id: l.user_id as string,
            entry: entryMap.get(l.entry_id as string),
          }))
          .filter((l) => Boolean(l.entry));
      }
    }

    const counts = new Map<string, number>();
    for (const l of links) counts.set(l.node_id, (counts.get(l.node_id) ?? 0) + 1);

    return {
      palace: { ...(palace as Palace), node_count: nodeList.length },
      nodes: nodeList.map((n) => ({ ...n, linked_entry_count: counts.get(n.id) ?? 0 })),
      edges: (edges ?? []) as PalaceEdge[],
      links,
    };
  }

  async createPalace(input: {
    palace: { id: string; name: string; description: string | null };
    nodes?: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
    edges?: Array<Omit<PalaceEdge, 'user_id'>>;
  }): Promise<Palace> {
    const client = getClient();
    const { data, error } = await client
      .from('palaces')
      .upsert(input.palace, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    if (input.nodes && input.nodes.length > 0) {
      const { error: nErr } = await client.from('palace_nodes').upsert(input.nodes, { onConflict: 'id' });
      if (nErr) throw nErr;
    }
    if (input.edges && input.edges.length > 0) {
      const { error: eErr } = await client.from('palace_edges').upsert(input.edges, { onConflict: 'id' });
      if (eErr) throw eErr;
    }
    return data as Palace;
  }

  async updatePalace(
    id: string,
    patch: { name?: string; description?: string | null }
  ): Promise<Palace> {
    const client = getClient();
    const { data, error } = await client
      .from('palaces')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as Palace;
  }

  async deletePalace(id: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('palaces').delete().eq('id', id);
    if (error) throw error;
  }

  async restorePalace(snapshot: PalaceDetail): Promise<void> {
    const client = getClient();
    await client.from('palaces').upsert({
      id: snapshot.palace.id,
      name: snapshot.palace.name,
      description: snapshot.palace.description,
    });
    if (snapshot.nodes.length > 0) {
      await client.from('palace_nodes').upsert(
        snapshot.nodes.map(({ linked_entry_count: _ignored, ...rest }) => rest)
      );
    }
    if (snapshot.edges.length > 0) {
      await client.from('palace_edges').upsert(snapshot.edges);
    }
    if (snapshot.links.length > 0) {
      await client.from('node_entry_links').upsert(
        snapshot.links.map(({ node_id, entry_id }) => ({ node_id, entry_id }))
      );
    }
  }

  async upsertNode(
    node: Omit<PalaceNode, 'user_id' | 'linked_entry_count'>
  ): Promise<PalaceNode> {
    const client = getClient();
    const { data, error } = await client
      .from('palace_nodes')
      .upsert(node, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    return data as PalaceNode;
  }

  async deleteNode(nodeId: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('palace_nodes').delete().eq('id', nodeId);
    if (error) throw error;
  }

  async restoreNode(snapshot: {
    node: PalaceNode;
    edges: PalaceEdge[];
    links: NodeEntryLink[];
  }): Promise<void> {
    const client = getClient();
    const { linked_entry_count: _ignored, ...cleanNode } = snapshot.node;
    await client.from('palace_nodes').upsert(cleanNode);
    if (snapshot.edges.length > 0) {
      await client.from('palace_edges').upsert(snapshot.edges);
    }
    if (snapshot.links.length > 0) {
      await client.from('node_entry_links').upsert(
        snapshot.links.map(({ node_id, entry_id }) => ({ node_id, entry_id }))
      );
    }
  }

  async createEdge(edge: Omit<PalaceEdge, 'user_id'>): Promise<PalaceEdge> {
    const client = getClient();
    const { data, error } = await client
      .from('palace_edges')
      .upsert(edge, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    return data as PalaceEdge;
  }

  async deleteEdge(edgeId: string): Promise<void> {
    const client = getClient();
    const { error } = await client.from('palace_edges').delete().eq('id', edgeId);
    if (error) throw error;
  }

  async linkEntryToNode(nodeId: string, entryId: string): Promise<void> {
    const client = getClient();
    const { error } = await client
      .from('node_entry_links')
      .upsert({ node_id: nodeId, entry_id: entryId }, { onConflict: 'node_id,entry_id' });
    if (error) throw error;
  }

  async unlinkEntryFromNode(nodeId: string, entryId: string): Promise<void> {
    const client = getClient();
    const { error } = await client
      .from('node_entry_links')
      .delete()
      .eq('node_id', nodeId)
      .eq('entry_id', entryId);
    if (error) throw error;
  }

  async getSettings(): Promise<Settings> {
    const client = getClient();
    const user = await this.getCurrentUser();
    if (!user) throw new Error('Not signed in');
    const { data } = await client
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (data) return data as Settings;
    const defaults: Settings = {
      user_id: user.id,
      reminder_enabled: true,
      reminder_delay_seconds: 60,
      reminder_interval_seconds: 30,
      reminder_max_repeats: 3,
      vibration_enabled: true,
      sound_enabled: false,
      text_size: 'normal',
      onboarding_done: false,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    };
    await client.from('user_settings').upsert(defaults, { onConflict: 'user_id' });
    return defaults;
  }

  async upsertSettings(patch: Partial<Settings>): Promise<Settings> {
    const client = getClient();
    const current = await this.getSettings();
    const next = { ...current, ...patch, user_id: current.user_id };
    const { data, error } = await client
      .from('user_settings')
      .upsert(next, { onConflict: 'user_id' })
      .select('*')
      .single();
    if (error) throw error;
    return data as Settings;
  }

  async replaceAllWithDemoData(seed: DemoSeedPayload): Promise<void> {
    const client = getClient();
    const user = await this.getCurrentUser();
    if (!user) throw new Error('Not signed in');
    await client.from('palaces').delete().eq('user_id', user.id);
    await client.from('entries').delete().eq('user_id', user.id);
    await client.from('tags').delete().eq('user_id', user.id);

    if (seed.tags.length > 0) {
      await client.from('tags').insert(seed.tags.map((t) => ({ ...t, user_id: user.id })));
    }
    if (seed.entries.length > 0) {
      await client.from('entries').insert(
        seed.entries.map((e) => ({
          id: e.id,
          user_id: user.id,
          text: e.text,
          started_at: e.started_at,
          saved_at: e.saved_at,
          entry_date: e.entry_date,
        }))
      );
      const tagLinks = seed.entries.flatMap((e) =>
        e.tagIds.map((tag_id) => ({ entry_id: e.id, tag_id, user_id: user.id }))
      );
      if (tagLinks.length > 0) {
        await client.from('entry_tags').insert(tagLinks);
      }
    }

    await client.from('palaces').insert({
      id: seed.palace.id,
      user_id: user.id,
      name: seed.palace.name,
      description: seed.palace.description,
    });
    if (seed.palace.nodes.length > 0) {
      await client
        .from('palace_nodes')
        .insert(seed.palace.nodes.map((n) => ({ ...n, user_id: user.id })));
    }
    if (seed.palace.edges.length > 0) {
      await client
        .from('palace_edges')
        .insert(seed.palace.edges.map((edge) => ({ ...edge, user_id: user.id })));
    }
    if (seed.palace.links.length > 0) {
      await client
        .from('node_entry_links')
        .insert(seed.palace.links.map((l) => ({ ...l, user_id: user.id })));
    }
  }
}
