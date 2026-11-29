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
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-[0.88rem] font-medium cursor-pointer transition-all ${
                selected
                  ? 'border-[#AEAC78] bg-[#EAEAC8] text-[#3D4428] font-semibold shadow-2xs'
                  : 'border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--rule-dark)]'
              }`}
            >
              {selected ? (
                <Check size={14} strokeWidth={2.5} className="text-[#3D4428]" aria-hidden="true" />
              ) : (
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ink }} aria-hidden="true" />
              )}
              <span>{tag.name}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleCreate} className="flex gap-2 max-w-[360px] pt-1">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={30}
          placeholder="New tag name…"
          aria-label="New tag name"
          className="h-9 flex-1 rounded-md border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.88rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="submit"
          className="h-9 inline-flex items-center gap-1.5 rounded-md border border-[var(--rule)] bg-[var(--surface)] px-3 text-[0.85rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)] transition-colors"
        >
          <Plus size={15} strokeWidth={2} aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>
    </div>
  );
}
