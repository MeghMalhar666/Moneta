import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitMerge, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../components/Toast';
import { uuid } from '../../lib/ids';
import { nextTagColor, resolveInkColor, TAG_PALETTE } from '../../lib/palette';
import {
  useCreateTag,
  useDeleteTag,
  useMergeTags,
  useRestoreTag,
  useTags,
  useUpdateTag,
} from '../../lib/queries/tags';
import { useThemeMode } from '../../lib/useThemeMode';
import type { TagWithCount } from '../../types/moneta';

export function TagListScreen() {
  const { data: tags = [], isLoading } = useTags();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  const restoreTag = useRestoreTag();
  const mergeTags = useMergeTags();
  const isDark = useThemeMode();

  const [newName, setNewName] = useState('');
  const [editingTag, setEditingTag] = useState<TagWithCount | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [mergingFrom, setMergingFrom] = useState<TagWithCount | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!cleaned) return;
    await createTag.mutateAsync({
      id: uuid(),
      name: cleaned,
      color: nextTagColor(tags.length),
    });
    setNewName('');
  };

  const openEdit = (tag: TagWithCount) => {
    setEditingTag(tag);
    setEditName(tag.name);
    setEditColor(tag.color);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTag) return;
    const cleaned = editName.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!cleaned) return;
    await updateTag.mutateAsync({
      id: editingTag.id,
      patch: { name: cleaned, color: editColor },
    });
    setEditingTag(null);
    showToast({ message: 'Tag updated' });
  };

  const handleDelete = async (tag: TagWithCount) => {
    const { entryIds } = await deleteTag.mutateAsync(tag.id);
    showToast({
      message: `Deleted tag "${tag.name}"`,
      actionLabel: 'Undo',
      durationMs: 8_000,
      onAction: async () => {
        await restoreTag.mutateAsync({ tag, entryIds });
      },
    });
  };

  const openMerge = (tag: TagWithCount) => {
    setMergingFrom(tag);
    const firstOther = tags.find((t) => t.id !== tag.id);
    setMergeTargetId(firstOther?.id ?? '');
  };

  const handleConfirmMerge = async () => {
    if (!mergingFrom || !mergeTargetId) return;
    await mergeTags.mutateAsync({ fromId: mergingFrom.id, toId: mergeTargetId });
    const target = tags.find((t) => t.id === mergeTargetId);
    setMergingFrom(null);
    showToast({ message: `Merged "${mergingFrom.name}" into "${target?.name ?? ''}"` });
  };

  const mergeTarget = tags.find((t) => t.id === mergeTargetId);

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-5">
      <header className="border-b border-[var(--rule)] pb-3">
        <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
          Tags
        </h1>
        <p className="m-0 mt-1 text-[0.95rem] text-[var(--ink-muted)]">
          Organize your notes your way, or say &ldquo;Tag medicine&rdquo; at the end of a note.
        </p>
      </header>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={30}
          placeholder="Create a new tag…"
          aria-label="New tag name"
          className="min-h-[48px] flex-1 min-w-[200px] rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-3.5 text-[1rem] text-[var(--ink)]"
        />
        <Button type="submit" variant="primary" icon={<Plus size={20} strokeWidth={1.75} />}>
          Create tag
        </Button>
      </form>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : tags.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-8 text-center">
          <p className="m-0 text-[1.05rem] text-[var(--ink-muted)]">
            No tags yet. Create one above or say &ldquo;Tag medicine&rdquo; while speaking a note.
          </p>
        </div>
      ) : (
        <ul className="m-0 list-none divide-y divide-[var(--rule)] rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-0">
          {tags.map((tag) => {
            const ink = resolveInkColor(tag.color, isDark);
            return (
              <li
                key={tag.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <Link
                  to={`/tags/${tag.id}`}
                  className="flex flex-1 min-w-[180px] items-center gap-3 text-[var(--ink)] no-underline min-h-[48px]"
                >
                  <span
                    className="h-4 w-4 rounded-[3px] shrink-0"
                    style={{ backgroundColor: ink }}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="font-semibold text-[1.05rem]">{tag.name}</div>
                    <div className="text-[0.89rem] text-[var(--ink-muted)] tabular-nums">
                      {tag.entry_count} {tag.entry_count === 1 ? 'note' : 'notes'}
                    </div>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(tag)}
                    className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.9rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
                  >
                    <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Rename</span>
                  </button>
                  {tags.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => openMerge(tag)}
                      className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.9rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
                    >
                      <GitMerge size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>Merge</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleDelete(tag)}
                    className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.9rem] font-medium text-[var(--danger)] cursor-pointer hover:border-[var(--danger)]"
                  >
                    <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={Boolean(editingTag)}
        onClose={() => setEditingTag(null)}
        title="Edit tag"
        maxWidthClass="max-w-[460px]"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[0.95rem] font-medium text-[var(--ink)]">Name</span>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={30}
              autoFocus
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
            />
          </label>

          <div className="space-y-2">
            <span className="block text-[0.95rem] font-medium text-[var(--ink)]">Ink colour</span>
            <div className="grid grid-cols-4 gap-2">
              {TAG_PALETTE.map((c) => {
                const selected = editColor.toLowerCase() === c.light.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setEditColor(c.light)}
                    className={`min-h-[48px] flex items-center gap-2 rounded-[4px] border px-2.5 text-[0.85rem] cursor-pointer ${
                      selected
                        ? 'border-[var(--ink)] bg-[var(--paper)] font-semibold'
                        : 'border-[var(--rule)] bg-[var(--surface)]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: isDark ? c.dark : c.light }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingTag(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save tag
            </Button>
          </div>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(mergingFrom)}
        onClose={() => setMergingFrom(null)}
        title="Merge tag"
        maxWidthClass="max-w-[460px]"
      >
        {mergingFrom ? (
          <div className="space-y-4">
            <p className="m-0 text-[1rem] text-[var(--ink)]">
              Merge <strong>{mergingFrom.name}</strong> into another tag. This cannot be undone.
            </p>
            <label className="block space-y-1">
              <span className="text-[0.95rem] font-medium text-[var(--ink)]">Merge into</span>
              <select
                value={mergeTargetId}
                onChange={(e) => setMergeTargetId(e.target.value)}
                className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
              >
                {tags
                  .filter((t) => t.id !== mergingFrom.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.entry_count})
                    </option>
                  ))}
              </select>
            </label>
            {mergeTarget ? (
              <p className="m-0 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] p-3 text-[0.95rem] text-[var(--ink)]">
                <strong>{mergingFrom.entry_count}</strong>{' '}
                {mergingFrom.entry_count === 1 ? 'note' : 'notes'} from{' '}
                <strong>{mergingFrom.name}</strong> will move to{' '}
                <strong>{mergeTarget.name}</strong>, and{' '}
                <strong>{mergingFrom.name}</strong> will be removed.
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setMergingFrom(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void handleConfirmMerge()}>
                Merge tags
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
