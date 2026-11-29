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
    <div className="flex flex-wrap gap-3 pt-1" aria-label="Attached photos">
      {photos.map((photo, index) => (
        <div
          key={photo.id}
          className="group relative h-20 w-20 overflow-hidden rounded-lg border border-[var(--rule)] bg-[var(--surface)] shadow-xs transition-transform hover:scale-[1.02]"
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
            className="absolute top-1 right-1 h-6 w-6 inline-flex items-center justify-center rounded-full bg-black/60 text-white cursor-pointer hover:bg-black/80 transition-colors"
          >
            <X size={13} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
