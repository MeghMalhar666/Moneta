import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, Trash2, X } from 'lucide-react';
import { Button } from '../../components/Button';
import { formatShortDate, formatTime } from '../../lib/dates';
import { PALACE_NODE_COLORS } from '../../lib/palette';
import { useThemeMode } from '../../lib/useThemeMode';
import type { NodeEntryLink, PalaceNode } from '../../types/moneta';
import { LinkEntryDialog } from './LinkEntryDialog';

export interface NodePanelProps {
  node: PalaceNode | null;
  links: NodeEntryLink[];
  onClose: () => void;
  onSaveNode: (patch: {
    label: string;
    note: string;
    sequence: number | null;
    color: string | null;
  }) => Promise<void>;
  onDeleteNode: (node: PalaceNode) => Promise<void>;
  onLinkEntry: (entryId: string) => Promise<void>;
  onUnlinkEntry: (entryId: string) => Promise<void>;
  isMobileDrawer?: boolean;
}

export function NodePanel(props: NodePanelProps) {
  if (!props.node) return null;
  return <NodePanelInner key={props.node.id} {...props} node={props.node} />;
}

function NodePanelInner({
  node,
  links,
  onClose,
  onSaveNode,
  onDeleteNode,
  onLinkEntry,
  onUnlinkEntry,
  isMobileDrawer = false,
}: {
  node: PalaceNode;
  links: NodeEntryLink[];
  onClose: () => void;
  onSaveNode: NodePanelProps['onSaveNode'];
  onDeleteNode: NodePanelProps['onDeleteNode'];
  onLinkEntry: NodePanelProps['onLinkEntry'];
  onUnlinkEntry: NodePanelProps['onUnlinkEntry'];
  isMobileDrawer?: boolean;
}) {
  const isDark = useThemeMode();
  const [label, setLabel] = useState(node.label);
  const [note, setNote] = useState(node.note);
  const [sequenceStr, setSequenceStr] = useState(node.sequence !== null ? String(node.sequence) : '');
  const [color, setColor] = useState<string | null>(node.color);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);

  const idleTimer = useRef<number | null>(null);
  const latestRef = useRef({ label, note, sequenceStr, color });
  latestRef.current = { label, note, sequenceStr, color };

  const persistNow = () => {
    const cur = latestRef.current;
    const seqNum = cur.sequenceStr.trim() === '' ? null : Number(cur.sequenceStr);
    void onSaveNode({
      label: cur.label.trim() || 'Place',
      note: cur.note,
      sequence: seqNum !== null && !Number.isNaN(seqNum) ? seqNum : null,
      color: cur.color,
    });
  };

  // Autosave after 1 s idle
  useEffect(() => {
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      persistNow();
    }, 1000);
    return () => {
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, [label, note, sequenceStr, color]);

  const linkedIds = new Set(links.map((l) => l.entry_id));

  const content = (
    <div className="flex flex-col h-full p-5 space-y-4 text-[var(--ink)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
        <h2 className="font-serif-display m-0 text-[1.2rem] font-semibold text-[var(--ink)]">
          Place details
        </h2>
        <button
          type="button"
          onClick={() => {
            persistNow();
            onClose();
          }}
          aria-label="Close panel"
          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors cursor-pointer"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {/* 1. Place name */}
        <label className="block space-y-1">
          <span className="text-[0.85rem] font-medium text-[var(--ink)]">Place name</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={persistNow}
            className="h-9 w-full rounded-md border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.92rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none transition-colors"
          />
        </label>

        {/* 2. What to remember here */}
        <label className="block space-y-1">
          <span className="text-[0.85rem] font-medium text-[var(--ink)]">What to remember here</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={persistNow}
            rows={3}
            placeholder="What belongs in this spatial anchor?…"
            className="w-full rounded-md border border-[var(--rule)] bg-[var(--paper)] p-2.5 text-[0.92rem] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none transition-colors resize-y"
          />
        </label>

        {/* 3. Walk order */}
        <label className="block space-y-1">
          <span className="text-[0.85rem] font-medium text-[var(--ink)]">Walk order</span>
          <input
            type="number"
            min={1}
            value={sequenceStr}
            onChange={(e) => setSequenceStr(e.target.value)}
            onBlur={persistNow}
            placeholder="Step number"
            className="h-9 w-32 rounded-md border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.92rem] text-[var(--ink)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
          />
        </label>

        {/* 4. Colour selection */}
        <div className="space-y-1.5">
          <span className="block text-[0.85rem] font-medium text-[var(--ink)]">Colour accent</span>
          <div className="grid grid-cols-2 gap-2">
            {PALACE_NODE_COLORS.map((c) => {
              const active = color?.toLowerCase() === c.light.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.light)}
                  className={`h-9 flex items-center gap-2 rounded-md border px-2.5 text-[0.82rem] cursor-pointer transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-bg)] font-semibold text-[var(--accent)]'
                      : 'border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--rule-dark)]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: isDark ? c.dark : c.light }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Linked notes */}
        <div className="space-y-2 border-t border-[var(--rule)] pt-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-[0.88rem] font-semibold text-[var(--ink)]">
              Linked notes ({links.length})
            </h3>
            <button
              type="button"
              onClick={() => setLinkDialogOpen(true)}
              className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              <Link2 size={13} />
              <span>Link note</span>
            </button>
          </div>

          {links.length === 0 ? (
            <p className="m-0 text-[0.82rem] text-[var(--ink-muted)] italic">
              No notes linked to this room yet.
            </p>
          ) : (
            <ul className="m-0 list-none space-y-2 p-0">
              {links.map((link) => {
                if (!link.entry) return null;
                return (
                  <li
                    key={link.entry_id}
                    className="flex items-start justify-between gap-2 rounded-md border border-[var(--rule)] bg-[var(--paper)] p-2.5 text-[0.85rem]"
                  >
                    <Link
                      to={`/day/${link.entry.entry_date}?highlight=${link.entry.id}`}
                      className="min-w-0 flex-1 text-[var(--ink)] no-underline hover:text-[var(--accent)] transition-colors"
                    >
                      <div className="text-[0.75rem] text-[var(--ink-muted)] tabular-nums">
                        {formatShortDate(link.entry.entry_date)} · {formatTime(link.entry.started_at)}
                      </div>
                      <div className="line-clamp-2 font-medium mt-0.5">
                        {link.entry.text || 'Photo note'}
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void onUnlinkEntry(link.entry_id)}
                      className="text-[0.78rem] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer underline shrink-0 ml-1"
                    >
                      Unlink
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 6. Delete place */}
        <div className="border-t border-[var(--rule)] pt-3">
          <Button
            variant="danger"
            size="sm"
            className="w-full"
            icon={<Trash2 size={15} />}
            onClick={() => void onDeleteNode(node)}
          >
            Delete place
          </Button>
        </div>
      </div>

      <LinkEntryDialog
        open={linkDialogOpen}
        linkedEntryIds={linkedIds}
        onClose={() => setLinkDialogOpen(false)}
        onLink={async (entryId) => {
          await onLinkEntry(entryId);
          setLinkDialogOpen(false);
        }}
      />
    </div>
  );

  if (isMobileDrawer) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-40 max-h-[75dvh] overflow-y-auto rounded-t-xl border-t border-[var(--rule)] bg-[var(--surface)] shadow-2xl">
        {content}
      </div>
    );
  }

  return <aside aria-label="Place details" className="h-full flex flex-col">{content}</aside>;
}
