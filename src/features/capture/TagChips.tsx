import { useState } from 'react';
import { Plus, Tag as TagIcon, X } from 'lucide-react';
import { useThemeMode } from '../../lib/useThemeMode';
import { uuid } from '../../lib/ids';
import { nextTagColor, resolveInkColor } from '../../lib/palette';
import { useCreateTag, useTags } from '../../lib/queries/tags';

interface TagChipsProps {
  selectedTagIds: string[];
  onToggleTag: (tagId: string) => void;
  onCloseInput?: () => void;
}

export function TagChips({ selectedTagIds, onToggleTag, onCloseInput }: TagChipsProps) {
  const { data: tags = [] } = useTags();
  const createTag = useCreateTag();
  const isDark = useThemeMode();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const topTags = tags.slice(0, 8);
  const extraSelected = tags.slice(8).filter((t) => selectedTagIds.includes(t.id));
  const visibleTags = [...topTags, ...extraSelected];

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!cleaned) {
      setAdding(false);
      onCloseInput?.();
      return;
    }
    const existing = tags.find((t) => t.name.toLowerCase() === cleaned.toLowerCase());
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        onToggleTag(existing.id);
      }
    } else {
      const created = await createTag.mutateAsync({
        id: uuid(),
        name: cleaned,
        color: nextTagColor(tags.length),
      });
      onToggleTag(created.id);
    }
    setNewName('');
    setAdding(false);
    onCloseInput?.();
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[0.8rem] font-medium text-[var(--ink-muted)] flex items-center gap-1 mr-1">
          <TagIcon size={13} />
          <span>Tags:</span>
        </span>

        {visibleTags.map((tag) => {
          const selected = selectedTagIds.includes(tag.id);
          const ink = resolveInkColor(tag.color, isDark);
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => onToggleTag(tag.id)}
              aria-pressed={selected}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[0.82rem] font-medium transition-all cursor-pointer ${
                selected
                  ? 'bg-[#EAEAC8] border border-[#AEAC78] text-[#3D4428] shadow-2xs font-semibold'
                  : 'bg-[var(--surface)] border border-[var(--rule)] text-[var(--ink-secondary)] hover:border-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: ink }}
                aria-hidden="true"
              />
              <span>{tag.name}</span>
            </button>
          );
        })}

        {!adding ? (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dashed border-[var(--rule)] bg-transparent text-[0.82rem] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer transition-colors"
          >
            <Plus size={13} strokeWidth={2} />
            <span>New tag</span>
          </button>
        ) : null}
      </div>

      {adding ? (
        <form onSubmit={handleAddTag} className="flex items-center gap-2 max-w-[320px] pt-1">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={30}
            autoFocus
            placeholder="Tag name…"
            aria-label="New tag name"
            className="h-8 flex-1 rounded-md border border-[var(--rule-dark)] bg-[var(--surface)] px-2.5 text-[0.88rem] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-[0.82rem] cursor-pointer hover:bg-[var(--accent-hover)] transition-colors"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAdding(false)}
            aria-label="Cancel tag"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X size={14} />
          </button>
        </form>
      ) : null}
    </div>
  );
}
