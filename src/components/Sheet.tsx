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
  maxWidthClass = 'max-w-[600px]',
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(28,27,25,0.45)] p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-sheet-in w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto rounded-t-[8px] md:rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_12px_32px_rgba(28,27,25,0.18)]`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--rule)] bg-[var(--surface)] px-5 py-3.5">
          <h2 className="font-serif-display text-[1.333rem] font-semibold m-0">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.95rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
