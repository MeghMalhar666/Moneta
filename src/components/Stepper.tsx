import { Minus, Plus } from 'lucide-react';

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
}

export function Stepper({ label, value, min, max, step, unit = '', onChange }: StepperProps) {
  const dec = () => onChange(Math.max(min, value - step));
  const inc = () => onChange(Math.min(max, value + step));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <div className="font-medium text-[0.98rem] text-[var(--ink)]">{label}</div>
        <div className="text-[0.84rem] text-[var(--ink-muted)] tabular-nums">
          {min}–{max} {unit}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={dec}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] font-medium cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed hover:border-[var(--ink)] hover:bg-[var(--surface)] active:bg-[var(--paper-darker)]"
        >
          <Minus size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="min-w-[72px] text-center font-semibold text-[1.05rem] tabular-nums text-[var(--ink)]">
          {value} {unit}
        </span>
        <button
          type="button"
          onClick={inc}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] font-medium cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed hover:border-[var(--ink)] hover:bg-[var(--surface)] active:bg-[var(--paper-darker)]"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
