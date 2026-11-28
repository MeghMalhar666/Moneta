import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { uuid } from '../../lib/ids';
import { nextTagColor, resolveInkColor } from '../../lib/palette';
import { useCreateTag, useTags } from '../../lib/queries/tags';
import { useThemeMode } from '../../lib/useThemeMode';

interface TagPickerProps {
  selectedTagIds: string[];
  onChange: (nextIds: string[]) => void;
}

export function TagPicker({ selectedTagIds, onChange }: TagPickerProps) {
  const { data: tags = [] } = useTags();
  const createTag = useCreateTag();
  const isDark = useThemeMode();
  const [newName, setNewName] = useState('');

  const toggle = (id: string) => {
    if (selectedTagIds.includes(id)) {
      onChange(selectedTagIds.filter((t) => t !== id));
    } else {
      onChange([...selectedTagIds, id]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!cleaned) return;
    const existing = tags.find((t) => t.name.toLowerCase() === cleaned.toLowerCase());
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        onChange([...selectedTagIds, existing.id]);
      }
    } else {
      const created = await createTag.mutateAsync({
        id: uuid(),
        name: cleaned,
        color: nextTagColor(tags.length),
      });
      onChange([...selectedTagIds, created.id]);
    }
    setNewName('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => {
          const selected = selectedTagIds.includes(tag.id);
          const ink = resolveInkColor(tag.color, isDark);
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => toggle(tag.id)}
              aria-pressed={selected}
              style={{ borderLeftWidth: '4px', borderLeftColor: ink }}
              className={`min-h-[48px] inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-[0.95rem] cursor-pointer ${
                selected
                  ? 'border-[var(--ink)] bg-[var(--paper)] font-semibold text-[var(--ink)]'
                  : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]'
              }`}
            >
              {selected ? (
                <Check size={16} strokeWidth={2.25} className="text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ink }} aria-hidden="true" />
              )}
              <span>{tag.name}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={30}
          placeholder="New tag name"
          aria-label="New tag name"
          className="min-h-[48px] flex-1 min-w-[160px] rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-3 text-[1rem] text-[var(--ink)]"
        />
        <button
          type="submit"
          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--ink)] bg-[var(--paper)] px-4 font-medium text-[var(--ink)] cursor-pointer hover:bg-[var(--rule)]"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Add tag</span>
        </button>
      </form>
    </div>
  );
}
