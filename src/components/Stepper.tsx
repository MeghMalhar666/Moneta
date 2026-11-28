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
    <div className="flex flex-wrap items-center justify-between gap-3 py-2">
      <div>
        <div className="font-medium text-[1rem] text-[var(--ink)]">{label}</div>
        <div className="text-[0.89rem] text-[var(--ink-muted)] tabular-nums">
          {min}–{max} {unit}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={dec}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-3 text-[var(--ink)] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--paper)]"
        >
          <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">Less</span>
        </button>
        <span className="min-w-[84px] text-center font-semibold text-[1.111rem] tabular-nums text-[var(--ink)]">
          {value} {unit}
        </span>
        <button
          type="button"
          onClick={inc}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-3 text-[var(--ink)] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--paper)]"
        >
          <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">More</span>
        </button>
      </div>
    </div>
  );
}
