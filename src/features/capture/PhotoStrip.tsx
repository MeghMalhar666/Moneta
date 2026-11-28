import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { DraftPhoto } from '../../types/moneta';

interface PhotoStripProps {
  photos: DraftPhoto[];
  onRemove: (id: string) => void;
}

export function PhotoStrip({ photos, onRemove }: PhotoStripProps) {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const p of photos) {
      next[p.id] = URL.createObjectURL(p.blob);
    }
    setUrls(next);
    return () => {
      Object.values(next).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [photos]);

  if (photos.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-3 pt-2" aria-label="Attached photos">
      {photos.map((photo, index) => (
        <div
          key={photo.id}
          className="relative h-24 w-24 overflow-hidden rounded-[8px] border border-[var(--ink)] bg-[var(--surface)]"
        >
          {urls[photo.id] ? (
            <img
              src={urls[photo.id]}
              alt={`Attached photo ${index + 1}`}
              className="h-full w-full object-cover"
            />
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(photo.id)}
            aria-label={`Remove photo ${index + 1}`}
            className="absolute right-0 top-0 min-h-[48px] min-w-[48px] inline-flex items-start justify-end p-1 cursor-pointer"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]">
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
