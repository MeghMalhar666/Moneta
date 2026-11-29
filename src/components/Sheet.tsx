import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-[560px]',
}: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[rgba(41,37,31,0.4)] backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-sheet-in w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto rounded-t-xl sm:rounded-xl border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] shadow-xl`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--rule)] bg-[var(--surface)]/95 backdrop-blur-xs px-6 py-4">
          <h2 className="font-serif-display text-[1.3rem] font-semibold tracking-tight m-0 text-[var(--ink)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--ink)] cursor-pointer transition-colors"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
