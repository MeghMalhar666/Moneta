import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const sizeClass =
    size === 'lg'
      ? 'min-h-[64px] px-6 text-[1.111rem] font-semibold'
      : 'min-h-[48px] px-4 text-[1rem] font-medium';

  const variantClass: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-[var(--accent-ink)] border border-[var(--accent)] hover:opacity-95 active:opacity-90',
    secondary:
      'bg-[var(--surface)] text-[var(--ink)] border border-[var(--ink)] hover:bg-[var(--paper)]',
    ghost:
      'bg-transparent text-[var(--ink)] border border-transparent hover:bg-[var(--surface)] hover:border-[var(--rule)]',
    danger:
      'bg-[var(--surface)] text-[var(--danger)] border border-[var(--danger)] hover:bg-[var(--paper)]',
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-[8px] cursor-pointer transition-opacity duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass[variant]} ${className}`}
      {...props}
    >
      {icon ? <span className="shrink-0" aria-hidden="true">{icon}</span> : null}
      <span>{children}</span>
    </button>
  );
}
