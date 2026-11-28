import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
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
  const extraSelected = tags
    .slice(8)
    .filter((t) => selectedTagIds.includes(t.id));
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
    <div className="space-y-2">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {visibleTags.map((tag) => {
          const selected = selectedTagIds.includes(tag.id);
          const ink = resolveInkColor(tag.color, isDark);
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => onToggleTag(tag.id)}
              aria-pressed={selected}
              style={{ borderLeftWidth: '4px', borderLeftColor: ink }}
              className={`min-h-[48px] shrink-0 inline-flex items-center gap-2 rounded-[4px] border border-[var(--rule)] px-3.5 py-2 text-[0.95rem] font-medium cursor-pointer transition-colors ${
                selected
                  ? 'border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] font-semibold'
                  : 'bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              {selected ? (
                <Check size={16} strokeWidth={2.25} aria-hidden="true" className="text-[var(--accent)]" />
              ) : (
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ink }}
                  aria-hidden="true"
                />
              )}
              <span>{tag.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="min-h-[48px] shrink-0 inline-flex items-center gap-1.5 rounded-[4px] border border-dashed border-[var(--ink-muted)] bg-[var(--surface)] px-3.5 py-2 text-[0.95rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          <span>Tag</span>
        </button>
      </div>

      {adding ? (
        <form onSubmit={handleAddTag} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={30}
            autoFocus
            placeholder="Tag name"
            aria-label="New tag name"
            className="min-h-[48px] flex-1 min-w-[180px] rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-3 text-[1rem] text-[var(--ink)]"
          />
          <button
            type="submit"
            className="min-h-[48px] px-4 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold cursor-pointer"
          >
            Add tag
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setNewName('');
              onCloseInput?.();
            }}
            className="min-h-[48px] px-4 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] font-medium cursor-pointer"
          >
            Cancel
          </button>
        </form>
      ) : null}
    </div>
  );
}
