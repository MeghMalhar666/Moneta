import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ArrowLeft, Maximize2, Plus, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toast';
import { uuid } from '../../lib/ids';
import { PALACE_NODE_COLORS } from '../../lib/palette';
import {
  useCreateEdge,
  useDeleteEdge,
  useDeleteNode,
  useLinkEntryToNode,
  usePalace,
  useRestoreNode,
  useUnlinkEntryFromNode,
  useUpsertNode,
} from '../../lib/queries/palaces';
import type { PalaceNode } from '../../types/moneta';
import { NodePanel } from './NodePanel';
import { PlaceNode, type PlaceFlowNode } from './PlaceNode';

const nodeTypes = { place: PlaceNode };

function PalaceCanvasInner() {
  const { id = '' } = useParams();
  const { data: detail, isLoading } = usePalace(id);
  const upsertNode = useUpsertNode(id);
  const deleteNode = useDeleteNode(id);
  const restoreNode = useRestoreNode(id);
  const createEdge = useCreateEdge(id);
  const deleteEdge = useDeleteEdge(id);
  const linkEntry = useLinkEntryToNode(id);
  const unlinkEntry = useUnlinkEntryFromNode(id);

  const rf = useReactFlow<PlaceFlowNode, Edge>();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [localNodes, setLocalNodes] = useState<PlaceFlowNode[]>([]);

  const flowNodes = useMemo<PlaceFlowNode[]>(() => {
    if (!detail) return [];
    return detail.nodes.map((n) => ({
      id: n.id,
      type: 'place',
      position: { x: n.x, y: n.y },
      selected: n.id === selectedNodeId,
      data: {
        label: n.label,
        note: n.note,
        sequence: n.sequence,
        color: n.color,
        linkedCount: n.linked_entry_count ?? 0,
      },
    }));
  }, [detail, selectedNodeId]);

  useEffect(() => {
    setLocalNodes(flowNodes);
  }, [flowNodes]);

  const flowEdges = useMemo<Edge[]>(() => {
    if (!detail) return [];
    return detail.edges.map((e) => ({
      id: e.id,
      source: e.source_node_id,
      target: e.target_node_id,
      selected: e.id === selectedEdgeId,
      style: {
        stroke: e.id === selectedEdgeId ? 'var(--accent)' : 'var(--ink-secondary)',
        strokeWidth: e.id === selectedEdgeId ? 2.5 : 1.75,
        strokeDasharray: '5 4',
      },
    }));
  }, [detail, selectedEdgeId]);

  const addPlaceAt = useCallback(
    async (x: number, y: number) => {
      if (!detail) return;
      const nextSeq =
        detail.nodes.reduce((max, n) => Math.max(max, n.sequence ?? 0), 0) + 1;
      const newId = uuid();
      await upsertNode.mutateAsync({
        id: newId,
        palace_id: id,
        label: `Place ${nextSeq}`,
        note: '',
        x: Math.round(x),
        y: Math.round(y),
        color: PALACE_NODE_COLORS[(nextSeq - 1) % PALACE_NODE_COLORS.length].light,
        sequence: nextSeq,
      });
      setSelectedNodeId(newId);
      setSelectedEdgeId(null);
    },
    [detail, id, upsertNode]
  );

  const handleAddCenterPlace = () => {
    const center = rf.screenToFlowPosition({
      x: window.innerWidth / 2 - 90,
      y: window.innerHeight / 2 - 40,
    });
    void addPlaceAt(center.x, center.y);
  };

  const handleNodeDragStop: OnNodeDrag<PlaceFlowNode> = (_event, node) => {
    const original = detail?.nodes.find((n) => n.id === node.id);
    if (!original) return;
    void upsertNode.mutateAsync({
      id: original.id,
      palace_id: original.palace_id,
      label: original.label,
      note: original.note,
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
      color: original.color,
      sequence: original.sequence,
    });
  };

  const handleConnect = (conn: Connection) => {
    if (!conn.source || !conn.target) return;
    if (conn.source === conn.target) return;
    const duplicate = detail?.edges.some(
      (e) =>
        (e.source_node_id === conn.source && e.target_node_id === conn.target) ||
        (e.source_node_id === conn.target && e.target_node_id === conn.source)
    );
    if (duplicate) return;
    void createEdge.mutateAsync({
      id: uuid(),
      palace_id: id,
      source_node_id: conn.source,
      target_node_id: conn.target,
    });
  };

  const handleDeleteNode = async (node: PalaceNode) => {
    if (!detail) return;
    const relatedEdges = detail.edges.filter(
      (e) => e.source_node_id === node.id || e.target_node_id === node.id
    );
    const relatedLinks = detail.links.filter((l) => l.node_id === node.id);
    setSelectedNodeId(null);
    await deleteNode.mutateAsync(node.id);
    showToast({
      message: `Deleted "${node.label}"`,
      actionLabel: 'Undo',
      durationMs: 8_000,
      onAction: async () => {
        await restoreNode.mutateAsync({
          node,
          edges: relatedEdges,
          links: relatedLinks,
        });
      },
    });
  };

  const handleDeleteSelectedEdge = async () => {
    if (!selectedEdgeId || !detail) return;
    const edge = detail.edges.find((e) => e.id === selectedEdgeId);
    if (!edge) return;
    setSelectedEdgeId(null);
    await deleteEdge.mutateAsync(edge.id);
    showToast({
      message: 'Path removed',
      actionLabel: 'Undo',
      durationMs: 8_000,
      onAction: async () => {
        await createEdge.mutateAsync({
          id: edge.id,
          palace_id: edge.palace_id,
          source_node_id: edge.source_node_id,
          target_node_id: edge.target_node_id,
        });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--ink-muted)]">
        Opening memory palace…
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-[600px] space-y-4 p-8 text-center">
        <h2 className="font-serif-display text-[1.4rem]">Palace not found</h2>
        <Link to="/palaces" className="text-[var(--accent)] underline">
          Back to all palaces
        </Link>
      </div>
    );
  }

  const activeNode = detail.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const activeLinks = activeNode
    ? detail.links.filter((l) => l.node_id === activeNode.id)
    : [];

  return (
    <div
      className="flex flex-col gap-3"
      style={{ height: 'calc(100dvh - 7rem)', minHeight: 420 }}
    >
      {/* Canvas Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 shrink-0 pb-1">
        <div className="flex items-center gap-3">
          <Link
            to="/palaces"
            className="h-9 inline-flex items-center gap-1.5 rounded-md border border-[var(--rule)] bg-[var(--surface)] px-3 text-[0.85rem] font-medium text-[var(--ink)] no-underline hover:border-[var(--ink)] transition-colors shadow-2xs"
          >
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            <span>Palaces</span>
          </Link>
          <div className="flex items-baseline gap-2">
            <h1 className="font-serif-display m-0 text-[1.35rem] sm:text-[1.5rem] font-semibold text-[var(--ink)]">
              {detail.palace.name}
            </h1>
            <span className="text-[0.8rem] text-[var(--ink-muted)] tabular-nums">
              ({detail.nodes.length} {detail.nodes.length === 1 ? 'place' : 'places'})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={<Plus size={16} strokeWidth={2} />}
            onClick={handleAddCenterPlace}
          >
            Add place
          </Button>
          {selectedEdgeId ? (
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 size={15} />}
              onClick={() => void handleDeleteSelectedEdge()}
            >
              Delete path
            </Button>
          ) : null}
        </div>
      </header>

      {/* Main Two-Column Layout Container: ZERO OVERLAP */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row rounded-xl border border-[var(--rule)] bg-[var(--surface)] shadow-xs overflow-hidden">
        {/* Main Floor-Plan Canvas Column */}
        <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[var(--paper)]">
          <ReactFlow
            nodes={localNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.25}
            fitViewOptions={{ padding: 0.18 }}
            onNodesChange={(changes) => {
              setLocalNodes((prev) =>
                prev.map((n) => {
                  const posChange = changes.find(
                    (c) => c.type === 'position' && c.id === n.id && c.position
                  );
                  if (posChange && posChange.type === 'position' && posChange.position) {
                    return { ...n, position: posChange.position };
                  }
                  return n;
                })
              );
            }}
            onNodeClick={(_e, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_e, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement;
              if (!target.classList.contains('react-flow__pane')) return;
              const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
              void addPlaceAt(pos.x, pos.y);
            }}
            onNodeDragStop={handleNodeDragStop}
            onConnect={handleConnect}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} color="var(--rule-dark)" />
          </ReactFlow>

          {/* Grouped Canvas Controls at Bottom-Left */}
          <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5 rounded-lg border border-[var(--rule)] bg-[var(--surface)]/95 backdrop-blur-xs p-1 shadow-sm">
            <button
              type="button"
              onClick={() => void rf.zoomIn()}
              aria-label="Zoom in"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer transition-colors"
            >
              <ZoomIn size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => void rf.zoomOut()}
              aria-label="Zoom out"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer transition-colors"
            >
              <ZoomOut size={16} strokeWidth={2} />
            </button>
            <div className="w-[1px] h-4 bg-[var(--rule)] mx-0.5" />
            <button
              type="button"
              onClick={() => void rf.fitView({ padding: 0.2 })}
              aria-label="Fit to view"
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-[0.8rem] font-medium text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer transition-colors"
            >
              <Maximize2 size={14} strokeWidth={2} />
              <span>Fit</span>
            </button>
          </div>
        </div>

        {/* Dedicated Desktop Editor Sidebar Column (25-30% width, side-by-side) */}
        {activeNode ? (
          <div className="hidden lg:flex w-[340px] xl:w-[380px] shrink-0 border-l border-[var(--rule)] bg-[var(--surface)] flex-col h-full overflow-hidden">
            <NodePanel
              node={activeNode}
              links={activeLinks}
              onClose={() => setSelectedNodeId(null)}
              onSaveNode={async (patch) => {
                if (!activeNode) return;
                await upsertNode.mutateAsync({
                  id: activeNode.id,
                  palace_id: activeNode.palace_id,
                  x: activeNode.x,
                  y: activeNode.y,
                  label: patch.label,
                  note: patch.note,
                  sequence: patch.sequence,
                  color: patch.color,
                });
              }}
              onDeleteNode={handleDeleteNode}
              onLinkEntry={async (entryId) => {
                if (!activeNode) return;
                await linkEntry.mutateAsync({ nodeId: activeNode.id, entryId });
                showToast({ message: 'Note linked to place' });
              }}
              onUnlinkEntry={async (entryId) => {
                if (!activeNode) return;
                await unlinkEntry.mutateAsync({ nodeId: activeNode.id, entryId });
                showToast({ message: 'Note unlinked' });
              }}
              isMobileDrawer={false}
            />
          </div>
        ) : null}
      </div>

      {/* Mobile Bottom Sheet Drawer (< lg) */}
      {activeNode ? (
        <div className="lg:hidden">
          <NodePanel
            node={activeNode}
            links={activeLinks}
            onClose={() => setSelectedNodeId(null)}
            onSaveNode={async (patch) => {
              if (!activeNode) return;
              await upsertNode.mutateAsync({
                id: activeNode.id,
                palace_id: activeNode.palace_id,
                x: activeNode.x,
                y: activeNode.y,
                label: patch.label,
                note: patch.note,
                sequence: patch.sequence,
                color: patch.color,
              });
            }}
            onDeleteNode={handleDeleteNode}
            onLinkEntry={async (entryId) => {
              if (!activeNode) return;
              await linkEntry.mutateAsync({ nodeId: activeNode.id, entryId });
              showToast({ message: 'Note linked to place' });
            }}
            onUnlinkEntry={async (entryId) => {
              if (!activeNode) return;
              await unlinkEntry.mutateAsync({ nodeId: activeNode.id, entryId });
              showToast({ message: 'Note unlinked' });
            }}
            isMobileDrawer={true}
          />
        </div>
      ) : null}
    </div>
  );
}

export function PalaceCanvas() {
  return (
    <ReactFlowProvider>
      <PalaceCanvasInner />
    </ReactFlowProvider>
  );
}
