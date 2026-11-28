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
      style={{ borderTopWidth: '4px', borderTopColor: ink }}
      className={`min-w-[180px] max-w-[230px] rounded-[6px] border bg-[var(--surface)] px-3.5 py-3 text-[var(--ink)] transition-colors ${
        selected ? 'border-2 border-[var(--accent)]' : 'border-[var(--ink)]'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-[var(--ink)] !bg-[var(--surface)]"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="text-[1.05rem] font-semibold leading-snug text-[var(--ink)] break-words">
          {data.label}
        </div>
        {data.sequence !== null && data.sequence !== undefined ? (
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--paper)] text-[0.85rem] font-bold tabular-nums text-[var(--ink)]"
            aria-label={`Walk step ${data.sequence}`}
          >
            {data.sequence}
          </span>
        ) : null}
      </div>

      {data.note ? (
        <p className="m-0 mt-1.5 line-clamp-2 text-[0.85rem] text-[var(--ink-muted)]">
          {data.note}
        </p>
      ) : null}

      <div className="mt-2 text-[0.8rem] font-medium text-[var(--ink-muted)] tabular-nums">
        {data.linkedCount === 0
          ? 'No linked notes'
          : `${data.linkedCount} ${data.linkedCount === 1 ? 'linked note' : 'linked notes'}`}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-[var(--ink)] !bg-[var(--surface)]"
      />
    </div>
  );
}
