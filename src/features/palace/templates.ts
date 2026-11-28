import { uuid } from '../../lib/ids';
import { PALACE_NODE_COLORS } from '../../lib/palette';
import type { PalaceEdge, PalaceNode } from '../../types/moneta';

export function buildHomeTemplate(palaceId: string): {
  nodes: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
  edges: Array<Omit<PalaceEdge, 'user_id'>>;
} {
  const rooms = [
    { label: 'Entrance', x: 40, y: 40, sequence: 1, color: PALACE_NODE_COLORS[0].light },
    { label: 'Living room', x: 300, y: 40, sequence: 2, color: PALACE_NODE_COLORS[1].light },
    { label: 'Kitchen', x: 560, y: 40, sequence: 3, color: PALACE_NODE_COLORS[2].light },
    { label: 'Bedroom', x: 40, y: 230, sequence: 4, color: PALACE_NODE_COLORS[3].light },
    { label: 'Bathroom', x: 300, y: 230, sequence: 5, color: PALACE_NODE_COLORS[4].light },
    { label: 'Garden', x: 560, y: 230, sequence: 6, color: PALACE_NODE_COLORS[5].light },
  ];

  const nodes = rooms.map((r) => ({
    id: uuid(),
    palace_id: palaceId,
    label: r.label,
    note: '',
    x: r.x,
    y: r.y,
    color: r.color,
    sequence: r.sequence,
  }));

  const edges: Array<Omit<PalaceEdge, 'user_id'>> = [];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    edges.push({
      id: uuid(),
      palace_id: palaceId,
      source_node_id: nodes[i].id,
      target_node_id: nodes[i + 1].id,
    });
  }

  return { nodes, edges };
}
