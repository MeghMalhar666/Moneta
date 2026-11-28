import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, Trash2, Unlink, X } from 'lucide-react';
import { Button } from '../../components/Button';
import { formatShortDate, formatTime } from '../../lib/dates';
import { PALACE_NODE_COLORS } from '../../lib/palette';
import { useThemeMode } from '../../lib/useThemeMode';
import type { NodeEntryLink, PalaceNode } from '../../types/moneta';
import { LinkEntryDialog } from './LinkEntryDialog';

interface NodePanelProps {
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
}

export function NodePanel({
  node,
  links,
  onClose,
  onSaveNode,
  onDeleteNode,
  onLinkEntry,
  onUnlinkEntry,
}: NodePanelProps) {
  if (!node) return null;
  return (
    <NodePanelInner
      key={node.id}
      node={node}
      links={links}
      onClose={onClose}
      onSaveNode={onSaveNode}
      onDeleteNode={onDeleteNode}
      onLinkEntry={onLinkEntry}
      onUnlinkEntry={onUnlinkEntry}
    />
  );
}

function NodePanelInner({
  node,
  links,
  onClose,
  onSaveNode,
  onDeleteNode,
  onLinkEntry,
  onUnlinkEntry,
}: {
  node: PalaceNode;
  links: NodeEntryLink[];
  onClose: () => void;
  onSaveNode: NodePanelProps['onSaveNode'];
  onDeleteNode: NodePanelProps['onDeleteNode'];
  onLinkEntry: NodePanelProps['onLinkEntry'];
  onUnlinkEntry: NodePanelProps['onUnlinkEntry'];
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

  return (
    <aside
      aria-label="Place details"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[78dvh] overflow-y-auto rounded-t-[8px] border-t-2 border-[var(--ink)] bg-[var(--surface)] p-5 shadow-[0_-8px_24px_rgba(28,27,25,0.16)] md:inset-y-0 md:left-auto md:right-0 md:top-0 md:max-h-none md:w-[380px] md:rounded-none md:border-l-2 md:border-t-0"
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
        <h2 className="font-serif-display m-0 text-[1.333rem] font-semibold text-[var(--ink)]">
          Place details
        </h2>
        <button
          type="button"
          onClick={() => {
            persistNow();
            onClose();
          }}
          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3 text-[0.9rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <div className="space-y-4">
        <label className="block space-y-1">
          <span className="text-[0.95rem] font-medium text-[var(--ink)]">Place name</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={persistNow}
            className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[0.95rem] font-medium text-[var(--ink)]">What to remember here</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={persistNow}
            rows={4}
            placeholder="Speak or type what belongs in this place…"
            className="w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 py-2.5 text-[1rem] text-[var(--ink)]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[0.95rem] font-medium text-[var(--ink)]">Walk order</span>
          <input
            type="number"
            min={1}
            value={sequenceStr}
            onChange={(e) => setSequenceStr(e.target.value)}
            onBlur={persistNow}
            placeholder="Optional number"
            className="min-h-[48px] w-36 rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)] tabular-nums"
          />
        </label>

        <div className="space-y-1.5">
          <span className="block text-[0.95rem] font-medium text-[var(--ink)]">Colour</span>
          <div className="grid grid-cols-2 gap-2">
            {PALACE_NODE_COLORS.map((c) => {
              const active = color?.toLowerCase() === c.light.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.light)}
                  className={`min-h-[48px] flex items-center gap-2 rounded-[4px] border px-2.5 text-[0.85rem] cursor-pointer ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--paper)] font-semibold'
                      : 'border-[var(--rule)] bg-[var(--surface)]'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-[2px] shrink-0"
                    style={{ backgroundColor: isDark ? c.dark : c.light }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--rule)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-[1rem] font-semibold text-[var(--ink)]">Linked notes</h3>
            <Button
              variant="secondary"
              icon={<Link2 size={18} strokeWidth={1.75} />}
              onClick={() => setLinkDialogOpen(true)}
            >
              Link note
            </Button>
          </div>

          {links.length === 0 ? (
            <p className="m-0 text-[0.9rem] text-[var(--ink-muted)]">
              No notes linked to this place yet.
            </p>
          ) : (
            <ul className="m-0 list-none space-y-2 p-0">
              {links.map((link) => {
                if (!link.entry) return null;
                return (
                  <li
                    key={link.entry_id}
                    className="flex items-start justify-between gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-3"
                  >
                    <Link
                      to={`/day/${link.entry.entry_date}?highlight=${link.entry.id}`}
                      className="min-w-0 flex-1 text-[var(--ink)] no-underline"
                    >
                      <div className="text-[0.82rem] text-[var(--ink-muted)] tabular-nums">
                        {formatShortDate(link.entry.entry_date)} · {formatTime(link.entry.started_at)}
                      </div>
                      <div className="line-clamp-2 text-[0.95rem] font-medium underline-offset-2 hover:underline">
                        {link.entry.text || 'Photo note'}
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void onUnlinkEntry(link.entry_id)}
                      className="min-h-[48px] shrink-0 inline-flex items-center gap-1 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-2.5 text-[0.85rem] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--ink)]"
                    >
                      <Unlink size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Unlink</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[var(--rule)] pt-4">
          <Button
            variant="danger"
            className="w-full"
            icon={<Trash2 size={18} strokeWidth={1.75} />}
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
    </aside>
  );
}
