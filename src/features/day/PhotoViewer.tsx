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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[rgba(23,22,20,0.92)] backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Full screen photo"
      onClick={onClose}
    >
      <div className="mb-3 flex w-full max-w-[900px] justify-end">
        <button
          type="button"
          onClick={onClose}
          className="h-10 inline-flex items-center gap-2 rounded-md border border-[var(--rule)] bg-[var(--surface)] px-4 font-semibold text-[0.9rem] text-[var(--ink)] cursor-pointer hover:bg-[var(--paper)] transition-colors shadow-sm"
        >
          <X size={18} strokeWidth={2} aria-hidden="true" />
          <span>Close photo</span>
        </button>
      </div>
      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[82dvh] max-w-full rounded-lg border border-[var(--rule)] object-contain shadow-2xl"
      />
    </div>
  );
}
