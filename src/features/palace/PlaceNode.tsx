import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { resolveInkColor } from '../../lib/palette';
import { useThemeMode } from '../../lib/useThemeMode';

export interface PlaceNodeData extends Record<string, unknown> {
  label: string;
  note: string;
  sequence: number | null;
  color: string | null;
  linkedCount: number;
}

export type PlaceFlowNode = Node<PlaceNodeData, 'place'>;

export function PlaceNode({ data, selected }: NodeProps<PlaceFlowNode>) {
  const isDark = useThemeMode();
  const ink = resolveInkColor(data.color, isDark);

  return (
    <div
      style={{ borderTopColor: ink, borderTopWidth: '3.5px' }}
      className={`min-w-[170px] max-w-[220px] rounded-lg border bg-[var(--surface)] px-3.5 py-3 text-[var(--ink)] shadow-2xs transition-all duration-150 select-none ${
        selected
          ? 'border-[#AEAC78] ring-2 ring-[#AEAC78]/40 shadow-xs'
          : 'border-[var(--rule)] hover:border-[var(--rule-dark)]'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border !border-[var(--ink-secondary)] !bg-[var(--surface)] !-left-1.5"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold text-[0.95rem] leading-snug text-[var(--ink)] break-words">
          {data.label}
        </div>
        {data.sequence !== null && data.sequence !== undefined ? (
          <span
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[0.72rem] font-bold tabular-nums text-[var(--ink-secondary)]"
            aria-label={`Walk order ${data.sequence}`}
          >
            {data.sequence}
          </span>
        ) : null}
      </div>

      {data.note ? (
        <p className="m-0 mt-1.5 line-clamp-2 text-[0.8rem] text-[var(--ink-muted)] leading-relaxed">
          {data.note}
        </p>
      ) : null}

      <div className="mt-2 text-[0.72rem] font-medium text-[var(--ink-muted)] tabular-nums">
        {data.linkedCount === 0
          ? 'No linked notes'
          : `${data.linkedCount} ${data.linkedCount === 1 ? 'linked note' : 'linked notes'}`}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border !border-[var(--ink-secondary)] !bg-[var(--surface)] !-right-1.5"
      />
    </div>
  );
}
