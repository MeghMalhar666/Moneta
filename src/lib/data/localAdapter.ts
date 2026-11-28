import Dexie, { type Table } from 'dexie';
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

const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';

interface EntryRow {
  id: string;
  user_id: string;
  text: string;
  started_at: string;
  saved_at: string;
  edited_at: string | null;
  entry_date: string;
  deleted_at: string | null;
}

interface EntryTagRow {
  key: string; // `${entry_id}:${tag_id}`
  entry_id: string;
  tag_id: string;
  user_id: string;
}

interface NodeEntryLinkRow {
  key: string; // `${node_id}:${entry_id}`
  node_id: string;
  entry_id: string;
  user_id: string;
}

class MonetaDexie extends Dexie {
  entries!: Table<EntryRow, string>;
  entry_photos!: Table<EntryPhoto, string>;
  tags!: Table<Tag, string>;
  entry_tags!: Table<EntryTagRow, string>;
  palaces!: Table<Palace, string>;
  palace_nodes!: Table<PalaceNode, string>;
  palace_edges!: Table<PalaceEdge, string>;
  node_entry_links!: Table<NodeEntryLinkRow, string>;
  user_settings!: Table<Settings, string>;

  constructor() {
    super('moneta-local-db');
    this.version(1).stores({
      entries: 'id, entry_date, started_at, deleted_at',
      entry_photos: 'id, entry_id',
      tags: 'id, name',
      entry_tags: 'key, entry_id, tag_id',
      palaces: 'id, updated_at',
      palace_nodes: 'id, palace_id',
      palace_edges: 'id, palace_id, source_node_id, target_node_id',
      node_entry_links: 'key, node_id, entry_id',
      user_settings: 'user_id',
    });
  }
}

export const localDb = new MonetaDexie();

const objectUrlCache = new Map<string, string>();

function getDefaultSettings(): Settings {
  return {
    user_id: LOCAL_USER_ID,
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
}

async function hydrateEntries(rows: EntryRow[]): Promise<Entry[]> {
  if (rows.length === 0) return [];
  const entryIds = rows.map((r) => r.id);
  const [allLinks, allTags, allPhotos] = await Promise.all([
    localDb.entry_tags.where('entry_id').anyOf(entryIds).toArray(),
    localDb.tags.toArray(),
    localDb.entry_photos.where('entry_id').anyOf(entryIds).toArray(),
  ]);

  const tagMap = new Map(allTags.map((t) => [t.id, t]));
  const linksByEntry = new Map<string, Tag[]>();
  for (const link of allLinks) {
    const tag = tagMap.get(link.tag_id);
    if (!tag) continue;
    const list = linksByEntry.get(link.entry_id) ?? [];
    list.push(tag);
    linksByEntry.set(link.entry_id, list);
  }

  const photosByEntry = new Map<string, EntryPhoto[]>();
  for (const photo of allPhotos) {
    const list = photosByEntry.get(photo.entry_id) ?? [];
    list.push(photo);
    photosByEntry.set(photo.entry_id, list);
  }

  return rows.map((r) => ({
    ...r,
    tags: (linksByEntry.get(r.id) ?? []).sort((a, b) => a.name.localeCompare(b.name)),
    photos: (photosByEntry.get(r.id) ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at)),
  }));
}

export class LocalAdapter implements DataAdapter {
  readonly mode = 'local' as const;

  async getCurrentUser(): Promise<AuthUser> {
    return { id: LOCAL_USER_ID, email: null, isAnonymous: true };
  }

  async ensureSession(): Promise<{ user: AuthUser; error?: string }> {
    return { user: { id: LOCAL_USER_ID, email: null, isAnonymous: true } };
  }

  async upgradeEmail(_email: string): Promise<{ error?: string }> {
    return { error: 'Cloud sync requires Supabase configuration.' };
  }

  async signOut(): Promise<void> {
    // Local mode stays active on device
  }

  async getEntriesByDate(date: string): Promise<Entry[]> {
    const rows = await localDb.entries
      .where('entry_date')
      .equals(date)
      .filter((e) => e.deleted_at === null)
      .toArray();
    rows.sort((a, b) => a.started_at.localeCompare(b.started_at));
    return hydrateEntries(rows);
  }

  async getEntryDays(from: string, to: string): Promise<string[]> {
    const rows = await localDb.entries
      .where('entry_date')
      .between(from, to, true, true)
      .filter((e) => e.deleted_at === null)
      .toArray();
    return Array.from(new Set(rows.map((r) => r.entry_date))).sort();
  }

  async searchEntries(params: {
    q: string;
    tagId?: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<Entry[]> {
    const query = params.q.trim().toLowerCase();
    let rows = await localDb.entries.filter((e) => e.deleted_at === null).toArray();

    if (params.from) {
      rows = rows.filter((e) => e.entry_date >= params.from!);
    }
    if (params.to) {
      rows = rows.filter((e) => e.entry_date <= params.to!);
    }
    if (query) {
      rows = rows.filter((e) => e.text.toLowerCase().includes(query));
    }

    if (params.tagId) {
      const links = await localDb.entry_tags.where('tag_id').equals(params.tagId).toArray();
      const allowed = new Set(links.map((l) => l.entry_id));
      rows = rows.filter((e) => allowed.has(e.id));
    }

    rows.sort((a, b) => b.started_at.localeCompare(a.started_at));
    const sliced = rows.slice(0, params.limit ?? 50);
    return hydrateEntries(sliced);
  }

  async getEntriesByTag(tagId: string, params?: { from?: string; to?: string }): Promise<Entry[]> {
    const links = await localDb.entry_tags.where('tag_id').equals(tagId).toArray();
    if (links.length === 0) return [];
    const entryIds = links.map((l) => l.entry_id);
    let rows = await localDb.entries
      .where('id')
      .anyOf(entryIds)
      .filter((e) => e.deleted_at === null)
      .toArray();

    if (params?.from) rows = rows.filter((e) => e.entry_date >= params.from!);
    if (params?.to) rows = rows.filter((e) => e.entry_date <= params.to!);

    rows.sort((a, b) => b.started_at.localeCompare(a.started_at));
    return hydrateEntries(rows);
  }

  async getRecentEntries(limit = 30): Promise<Entry[]> {
    const rows = await localDb.entries.filter((e) => e.deleted_at === null).toArray();
    rows.sort((a, b) => b.started_at.localeCompare(a.started_at));
    return hydrateEntries(rows.slice(0, limit));
  }

  async createEntry(input: CreateEntryInput): Promise<Entry> {
    const now = new Date().toISOString();
    await localDb.transaction(
      'rw',
      [localDb.entries, localDb.tags, localDb.entry_tags, localDb.entry_photos],
      async () => {
        await localDb.entries.put({
          id: input.id,
          user_id: LOCAL_USER_ID,
          text: input.text,
          started_at: input.started_at,
          saved_at: input.saved_at,
          edited_at: null,
          entry_date: input.entry_date,
          deleted_at: null,
        });

        const resolvedTagIds = [...input.tagIds];
        for (const nt of input.newTags) {
          const existing = await localDb.tags
            .filter((t) => t.name.toLowerCase() === nt.name.toLowerCase())
            .first();
          if (existing) {
            resolvedTagIds.push(existing.id);
          } else {
            await localDb.tags.put({
              id: nt.id,
              user_id: LOCAL_USER_ID,
              name: nt.name,
              color: nt.color,
              created_at: now,
            });
            resolvedTagIds.push(nt.id);
          }
        }

        const uniqueTagIds = Array.from(new Set(resolvedTagIds));
        for (const tagId of uniqueTagIds) {
          await localDb.entry_tags.put({
            key: `${input.id}:${tagId}`,
            entry_id: input.id,
            tag_id: tagId,
            user_id: LOCAL_USER_ID,
          });
        }

        for (const photo of input.photos) {
          await localDb.entry_photos.put({
            id: photo.id,
            entry_id: input.id,
            user_id: LOCAL_USER_ID,
            storage_path: photo.storage_path,
            local_blob: photo.blob,
            width: photo.width,
            height: photo.height,
            created_at: now,
          });
        }
      }
    );

    const row = await localDb.entries.get(input.id);
    if (!row) throw new Error('Failed to persist entry locally');
    const [hydrated] = await hydrateEntries([row]);
    return hydrated;
  }

  async updateEntry(input: UpdateEntryInput): Promise<Entry> {
    const now = new Date().toISOString();
    await localDb.transaction(
      'rw',
      [localDb.entries, localDb.entry_tags, localDb.entry_photos],
      async () => {
        await localDb.entries.update(input.id, {
          text: input.text,
          started_at: input.started_at,
          edited_at: input.edited_at,
          entry_date: input.entry_date,
        });

        await localDb.entry_tags.where('entry_id').equals(input.id).delete();
        for (const tagId of Array.from(new Set(input.tagIds))) {
          await localDb.entry_tags.put({
            key: `${input.id}:${tagId}`,
            entry_id: input.id,
            tag_id: tagId,
            user_id: LOCAL_USER_ID,
          });
        }

        for (const photoId of input.removedPhotoIds) {
          await localDb.entry_photos.delete(photoId);
        }

        for (const photo of input.addedPhotos) {
          await localDb.entry_photos.put({
            id: photo.id,
            entry_id: input.id,
            user_id: LOCAL_USER_ID,
            storage_path: photo.storage_path,
            local_blob: photo.blob,
            width: photo.width,
            height: photo.height,
            created_at: now,
          });
        }
      }
    );

    const row = await localDb.entries.get(input.id);
    if (!row) throw new Error('Entry not found');
    const [hydrated] = await hydrateEntries([row]);
    return hydrated;
  }

  async softDeleteEntry(id: string, deletedAt: string): Promise<void> {
    await localDb.entries.update(id, { deleted_at: deletedAt });
  }

  async restoreEntry(id: string): Promise<void> {
    await localDb.entries.update(id, { deleted_at: null });
  }

  async purgeEntry(id: string): Promise<void> {
    await localDb.transaction(
      'rw',
      [localDb.entries, localDb.entry_photos, localDb.entry_tags, localDb.node_entry_links],
      async () => {
        const photos = await localDb.entry_photos.where('entry_id').equals(id).toArray();
        for (const p of photos) {
          const url = objectUrlCache.get(p.id);
          if (url) {
            URL.revokeObjectURL(url);
            objectUrlCache.delete(p.id);
          }
        }
        await localDb.entry_photos.where('entry_id').equals(id).delete();
        await localDb.entry_tags.where('entry_id').equals(id).delete();
        await localDb.node_entry_links.where('entry_id').equals(id).delete();
        await localDb.entries.delete(id);
      }
    );
  }

  async purgeStaleDeletedEntries(olderThanMs: number): Promise<void> {
    const cutoff = Date.now() - olderThanMs;
    const stale = await localDb.entries
      .filter((e) => e.deleted_at !== null && new Date(e.deleted_at).getTime() < cutoff)
      .toArray();
    for (const entry of stale) {
      await this.purgeEntry(entry.id);
    }
  }

  async getPhotoUrls(photos: EntryPhoto[]): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    for (const p of photos) {
      const cached = objectUrlCache.get(p.id);
      if (cached) {
        result[p.id] = cached;
        continue;
      }
      const row = p.local_blob ? p : await localDb.entry_photos.get(p.id);
      if (row?.local_blob) {
        const url = URL.createObjectURL(row.local_blob);
        objectUrlCache.set(p.id, url);
        result[p.id] = url;
      }
    }
    return result;
  }

  async getTags(): Promise<TagWithCount[]> {
    const [tags, links, entries] = await Promise.all([
      localDb.tags.toArray(),
      localDb.entry_tags.toArray(),
      localDb.entries.filter((e) => e.deleted_at === null).toArray(),
    ]);
    const activeEntries = new Set(entries.map((e) => e.id));
    const counts = new Map<string, number>();
    for (const l of links) {
      if (activeEntries.has(l.entry_id)) {
        counts.set(l.tag_id, (counts.get(l.tag_id) ?? 0) + 1);
      }
    }
    return tags
      .map((t) => ({ ...t, entry_count: counts.get(t.id) ?? 0 }))
      .sort((a, b) => b.entry_count - a.entry_count || a.name.localeCompare(b.name));
  }

  async getEntryIdsForTag(tagId: string): Promise<string[]> {
    const links = await localDb.entry_tags.where('tag_id').equals(tagId).toArray();
    return links.map((l) => l.entry_id);
  }

  async createTag(tag: { id: string; name: string; color: string }): Promise<Tag> {
    const existing = await localDb.tags
      .filter((t) => t.name.toLowerCase() === tag.name.toLowerCase())
      .first();
    if (existing) return existing;
    const row: Tag = {
      id: tag.id,
      user_id: LOCAL_USER_ID,
      name: tag.name,
      color: tag.color,
      created_at: new Date().toISOString(),
    };
    await localDb.tags.put(row);
    return row;
  }

  async updateTag(id: string, patch: { name?: string; color?: string }): Promise<Tag> {
    await localDb.tags.update(id, patch);
    const updated = await localDb.tags.get(id);
    if (!updated) throw new Error('Tag not found');
    return updated;
  }

  async deleteTag(id: string): Promise<void> {
    await localDb.transaction('rw', [localDb.tags, localDb.entry_tags], async () => {
      await localDb.entry_tags.where('tag_id').equals(id).delete();
      await localDb.tags.delete(id);
    });
  }

  async restoreTag(tag: Tag, entryIds: string[]): Promise<void> {
    await localDb.transaction('rw', [localDb.tags, localDb.entry_tags], async () => {
      await localDb.tags.put(tag);
      for (const entryId of entryIds) {
        await localDb.entry_tags.put({
          key: `${entryId}:${tag.id}`,
          entry_id: entryId,
          tag_id: tag.id,
          user_id: LOCAL_USER_ID,
        });
      }
    });
  }

  async mergeTags(fromId: string, toId: string): Promise<void> {
    if (fromId === toId) return;
    await localDb.transaction('rw', [localDb.tags, localDb.entry_tags], async () => {
      const target = await localDb.tags.get(toId);
      if (!target) throw new Error('Target tag not found');
      const links = await localDb.entry_tags.where('tag_id').equals(fromId).toArray();
      for (const link of links) {
        await localDb.entry_tags.put({
          key: `${link.entry_id}:${toId}`,
          entry_id: link.entry_id,
          tag_id: toId,
          user_id: LOCAL_USER_ID,
        });
      }
      await localDb.entry_tags.where('tag_id').equals(fromId).delete();
      await localDb.tags.delete(fromId);
    });
  }

  async getPalaces(): Promise<Palace[]> {
    const [palaces, nodes] = await Promise.all([
      localDb.palaces.toArray(),
      localDb.palace_nodes.toArray(),
    ]);
    const counts = new Map<string, number>();
    for (const n of nodes) {
      counts.set(n.palace_id, (counts.get(n.palace_id) ?? 0) + 1);
    }
    return palaces
      .map((p) => ({ ...p, node_count: counts.get(p.id) ?? 0 }))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  async getPalace(id: string): Promise<PalaceDetail | null> {
    const palace = await localDb.palaces.get(id);
    if (!palace) return null;
    const [nodes, edges, rawLinks, activeEntries] = await Promise.all([
      localDb.palace_nodes.where('palace_id').equals(id).toArray(),
      localDb.palace_edges.where('palace_id').equals(id).toArray(),
      localDb.node_entry_links.toArray(),
      localDb.entries.filter((e) => e.deleted_at === null).toArray(),
    ]);

    const nodeIds = new Set(nodes.map((n) => n.id));
    const relevantLinks = rawLinks.filter((l) => nodeIds.has(l.node_id));
    const entryMap = new Map((await hydrateEntries(activeEntries)).map((e) => [e.id, e]));

    const validLinks: NodeEntryLink[] = [];
    const linkCounts = new Map<string, number>();
    for (const l of relevantLinks) {
      const entry = entryMap.get(l.entry_id);
      if (!entry) continue; // deleted entry should not appear on node
      validLinks.push({
        node_id: l.node_id,
        entry_id: l.entry_id,
        user_id: l.user_id,
        entry,
      });
      linkCounts.set(l.node_id, (linkCounts.get(l.node_id) ?? 0) + 1);
    }

    const enrichedNodes = nodes
      .map((n) => ({ ...n, linked_entry_count: linkCounts.get(n.id) ?? 0 }))
      .sort((a, b) => (a.sequence ?? 9999) - (b.sequence ?? 9999));

    return {
      palace: { ...palace, node_count: nodes.length },
      nodes: enrichedNodes,
      edges,
      links: validLinks,
    };
  }

  async createPalace(input: {
    palace: { id: string; name: string; description: string | null };
    nodes?: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
    edges?: Array<Omit<PalaceEdge, 'user_id'>>;
  }): Promise<Palace> {
    const now = new Date().toISOString();
    const palace: Palace = {
      id: input.palace.id,
      user_id: LOCAL_USER_ID,
      name: input.palace.name,
      description: input.palace.description,
      created_at: now,
      updated_at: now,
      node_count: input.nodes?.length ?? 0,
    };

    await localDb.transaction(
      'rw',
      [localDb.palaces, localDb.palace_nodes, localDb.palace_edges],
      async () => {
        await localDb.palaces.put(palace);
        for (const n of input.nodes ?? []) {
          await localDb.palace_nodes.put({ ...n, user_id: LOCAL_USER_ID });
        }
        for (const e of input.edges ?? []) {
          await localDb.palace_edges.put({ ...e, user_id: LOCAL_USER_ID });
        }
      }
    );
    return palace;
  }

  async updatePalace(
    id: string,
    patch: { name?: string; description?: string | null }
  ): Promise<Palace> {
    await localDb.palaces.update(id, { ...patch, updated_at: new Date().toISOString() });
    const updated = await localDb.palaces.get(id);
    if (!updated) throw new Error('Palace not found');
    return updated;
  }

  async deletePalace(id: string): Promise<void> {
    await localDb.transaction(
      'rw',
      [localDb.palaces, localDb.palace_nodes, localDb.palace_edges, localDb.node_entry_links],
      async () => {
        const nodes = await localDb.palace_nodes.where('palace_id').equals(id).toArray();
        for (const n of nodes) {
          await localDb.node_entry_links.where('node_id').equals(n.id).delete();
        }
        await localDb.palace_edges.where('palace_id').equals(id).delete();
        await localDb.palace_nodes.where('palace_id').equals(id).delete();
        await localDb.palaces.delete(id);
      }
    );
  }

  async restorePalace(snapshot: PalaceDetail): Promise<void> {
    await localDb.transaction(
      'rw',
      [localDb.palaces, localDb.palace_nodes, localDb.palace_edges, localDb.node_entry_links],
      async () => {
        await localDb.palaces.put(snapshot.palace);
        for (const n of snapshot.nodes) {
          const { linked_entry_count: _ignored, ...cleanNode } = n;
          await localDb.palace_nodes.put(cleanNode);
        }
        for (const e of snapshot.edges) {
          await localDb.palace_edges.put(e);
        }
        for (const l of snapshot.links) {
          await localDb.node_entry_links.put({
            key: `${l.node_id}:${l.entry_id}`,
            node_id: l.node_id,
            entry_id: l.entry_id,
            user_id: l.user_id,
          });
        }
      }
    );
  }

  async upsertNode(
    node: Omit<PalaceNode, 'user_id' | 'linked_entry_count'>
  ): Promise<PalaceNode> {
    const full: PalaceNode = { ...node, user_id: LOCAL_USER_ID };
    await localDb.transaction('rw', [localDb.palace_nodes, localDb.palaces], async () => {
      await localDb.palace_nodes.put(full);
      await localDb.palaces.update(node.palace_id, { updated_at: new Date().toISOString() });
    });
    return full;
  }

  async deleteNode(nodeId: string): Promise<void> {
    await localDb.transaction(
      'rw',
      [localDb.palace_nodes, localDb.palace_edges, localDb.node_entry_links, localDb.palaces],
      async () => {
        const node = await localDb.palace_nodes.get(nodeId);
        await localDb.node_entry_links.where('node_id').equals(nodeId).delete();
        await localDb.palace_edges.where('source_node_id').equals(nodeId).delete();
        await localDb.palace_edges.where('target_node_id').equals(nodeId).delete();
        await localDb.palace_nodes.delete(nodeId);
        if (node) {
          await localDb.palaces.update(node.palace_id, { updated_at: new Date().toISOString() });
        }
      }
    );
  }

  async restoreNode(snapshot: {
    node: PalaceNode;
    edges: PalaceEdge[];
    links: NodeEntryLink[];
  }): Promise<void> {
    await localDb.transaction(
      'rw',
      [localDb.palace_nodes, localDb.palace_edges, localDb.node_entry_links, localDb.palaces],
      async () => {
        const { linked_entry_count: _ignored, ...cleanNode } = snapshot.node;
        await localDb.palace_nodes.put(cleanNode);
        for (const e of snapshot.edges) {
          await localDb.palace_edges.put(e);
        }
        for (const l of snapshot.links) {
          await localDb.node_entry_links.put({
            key: `${l.node_id}:${l.entry_id}`,
            node_id: l.node_id,
            entry_id: l.entry_id,
            user_id: l.user_id,
          });
        }
        await localDb.palaces.update(snapshot.node.palace_id, {
          updated_at: new Date().toISOString(),
        });
      }
    );
  }

  async createEdge(edge: Omit<PalaceEdge, 'user_id'>): Promise<PalaceEdge> {
    if (edge.source_node_id === edge.target_node_id) {
      throw new Error('Cannot connect a place to itself');
    }
    const existing = await localDb.palace_edges
      .where('palace_id')
      .equals(edge.palace_id)
      .filter(
        (e) =>
          (e.source_node_id === edge.source_node_id && e.target_node_id === edge.target_node_id) ||
          (e.source_node_id === edge.target_node_id && e.target_node_id === edge.source_node_id)
      )
      .first();
    if (existing) return existing;

    const full: PalaceEdge = { ...edge, user_id: LOCAL_USER_ID };
    await localDb.palace_edges.put(full);
    return full;
  }

  async deleteEdge(edgeId: string): Promise<void> {
    await localDb.palace_edges.delete(edgeId);
  }

  async linkEntryToNode(nodeId: string, entryId: string): Promise<void> {
    await localDb.node_entry_links.put({
      key: `${nodeId}:${entryId}`,
      node_id: nodeId,
      entry_id: entryId,
      user_id: LOCAL_USER_ID,
    });
  }

  async unlinkEntryFromNode(nodeId: string, entryId: string): Promise<void> {
    await localDb.node_entry_links.delete(`${nodeId}:${entryId}`);
  }

  async getSettings(): Promise<Settings> {
    const existing = await localDb.user_settings.get(LOCAL_USER_ID);
    if (existing) return existing;
    const defaults = getDefaultSettings();
    await localDb.user_settings.put(defaults);
    return defaults;
  }

  async upsertSettings(patch: Partial<Settings>): Promise<Settings> {
    const current = await this.getSettings();
    const next: Settings = { ...current, ...patch, user_id: LOCAL_USER_ID };
    await localDb.user_settings.put(next);
    return next;
  }

  async replaceAllWithDemoData(seed: DemoSeedPayload): Promise<void> {
    const now = new Date().toISOString();
    await localDb.transaction(
      'rw',
      [
        localDb.entries,
        localDb.entry_photos,
        localDb.tags,
        localDb.entry_tags,
        localDb.palaces,
        localDb.palace_nodes,
        localDb.palace_edges,
        localDb.node_entry_links,
      ],
      async () => {
        await localDb.node_entry_links.clear();
        await localDb.palace_edges.clear();
        await localDb.palace_nodes.clear();
        await localDb.palaces.clear();
        await localDb.entry_tags.clear();
        await localDb.entry_photos.clear();
        await localDb.entries.clear();
        await localDb.tags.clear();

        for (const t of seed.tags) {
          await localDb.tags.put({
            id: t.id,
            user_id: LOCAL_USER_ID,
            name: t.name,
            color: t.color,
            created_at: now,
          });
        }

        for (const e of seed.entries) {
          await localDb.entries.put({
            id: e.id,
            user_id: LOCAL_USER_ID,
            text: e.text,
            started_at: e.started_at,
            saved_at: e.saved_at,
            edited_at: null,
            entry_date: e.entry_date,
            deleted_at: null,
          });
          for (const tagId of e.tagIds) {
            await localDb.entry_tags.put({
              key: `${e.id}:${tagId}`,
              entry_id: e.id,
              tag_id: tagId,
              user_id: LOCAL_USER_ID,
            });
          }
        }

        await localDb.palaces.put({
          id: seed.palace.id,
          user_id: LOCAL_USER_ID,
          name: seed.palace.name,
          description: seed.palace.description,
          created_at: now,
          updated_at: now,
        });
        for (const n of seed.palace.nodes) {
          await localDb.palace_nodes.put({ ...n, user_id: LOCAL_USER_ID });
        }
        for (const edge of seed.palace.edges) {
          await localDb.palace_edges.put({ ...edge, user_id: LOCAL_USER_ID });
        }
        for (const link of seed.palace.links) {
          await localDb.node_entry_links.put({
            key: `${link.node_id}:${link.entry_id}`,
            node_id: link.node_id,
            entry_id: link.entry_id,
            user_id: LOCAL_USER_ID,
          });
        }
      }
    );
  }
}
