import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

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
  const sizeClass: Record<ButtonSize, string> = {
    sm: 'min-h-[38px] px-3 text-[0.85rem] font-medium rounded-md gap-1.5',
    md: 'min-h-[44px] px-4 text-[0.92rem] font-medium rounded-md gap-2',
    lg: 'min-h-[54px] px-6 text-[1.05rem] font-semibold rounded-md gap-2.5',
  };

  const variantClass: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs hover:bg-[var(--accent-hover)] active:translate-y-[0.5px]',
    secondary:
      'bg-[var(--surface)] text-[var(--ink)] border border-[var(--rule)] shadow-xs hover:border-[var(--rule-dark)] hover:bg-[var(--paper)] active:bg-[var(--paper-darker)]',
    ghost:
      'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:text-[var(--ink)] hover:bg-[var(--surface)]',
    danger:
      'bg-[var(--surface)] text-[var(--danger)] border border-[var(--rule)] hover:border-[var(--danger)] hover:bg-[var(--danger-bg)]',
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center cursor-pointer transition-all duration-150 select-none disabled:opacity-45 disabled:cursor-not-allowed ${sizeClass[size]} ${variantClass[variant]} ${className}`}
      {...props}
    >
      {icon ? <span className="shrink-0" aria-hidden="true">{icon}</span> : null}
      <span>{children}</span>
    </button>
  );
}
