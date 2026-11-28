import { useEffect } from 'react';
import { X } from 'lucide-react';

interface PhotoViewerProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export function PhotoViewer({ src, alt = 'Note photo', onClose }: PhotoViewerProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[rgba(23,22,20,0.92)] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Full screen photo"
      onClick={onClose}
    >
      <div className="mb-3 flex w-full max-w-[900px] justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] inline-flex items-center gap-2 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-4 font-semibold text-[var(--ink)] cursor-pointer"
        >
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>Close photo</span>
        </button>
      </div>
      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[80dvh] max-w-full rounded-[8px] border border-[var(--rule)] object-contain"
      />
    </div>
  );
}
