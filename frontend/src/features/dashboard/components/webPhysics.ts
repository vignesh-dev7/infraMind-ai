/** Positions for the web view: springs hold it together, repulsion spreads it out. */

export interface WebNode {
  id: string;
  /** Node this one is tied to by a thread. */
  parent: string | null;
  kind: 'hub' | 'namespace' | 'pod';
  /** Length of the thread when at rest. */
  length: number;
  /** Where the node drifts back to. Only the hub and namespaces have a home. */
  home?: { x: number; y: number };
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Beyond this, only pods of the same namespace push each other apart. */
const ALL_PAIRS_LIMIT = 200;
const MARGIN = 14;

function push(a: WebNode, b: WebNode, min: number, strength: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (distance >= min) return;
  const s = ((min - distance) / distance) * strength;
  a.vx -= dx * s;
  a.vy -= dy * s;
  b.vx += dx * s;
  b.vy += dy * s;
}

function pull(a: WebNode, b: WebNode, length: number, strength: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  const s = ((distance - length) / distance) * strength;
  a.vx += dx * s;
  a.vy += dy * s;
  b.vx -= dx * s;
  b.vy -= dy * s;
}

/** Move everything one frame. `held` is the node under the pointer. */
export function step(
  nodes: Map<string, WebNode>,
  width: number,
  height: number,
  tick: number,
  held: string | null,
) {
  const namespaces: WebNode[] = [];
  const pods: WebNode[] = [];
  for (const node of nodes.values()) {
    if (node.home) {
      node.vx += (node.home.x - node.x) * 0.004;
      node.vy += (node.home.y - node.y) * 0.004;
    }
    const parent = node.parent ? nodes.get(node.parent) : undefined;
    if (parent) pull(parent, node, node.length, node.kind === 'pod' ? 0.012 : 0.003);
    if (node.kind === 'namespace') namespaces.push(node);
    if (node.kind === 'pod') pods.push(node);
  }

  namespaces.forEach((a, i) => {
    for (const b of namespaces.slice(i + 1)) push(a, b, Math.min(130, width * 0.22), 0.008);
  });
  const allPairs = pods.length <= ALL_PAIRS_LIMIT;
  pods.forEach((a, i) => {
    // A gentle sway, so the web looks alive.
    a.vx += Math.sin(tick * 0.02 + i) * 0.02;
    a.vy += Math.cos(tick * 0.017 + i * 2) * 0.02;
    for (let j = i + 1; j < pods.length; j += 1) {
      const b = pods[j]!;
      if (allPairs || a.parent === b.parent) push(a, b, 20, 0.04);
    }
  });

  for (const node of nodes.values()) {
    if (node.id === held) {
      node.vx = 0;
      node.vy = 0;
      continue;
    }
    node.vx *= 0.88;
    node.vy *= 0.88;
    node.x = Math.min(width - MARGIN, Math.max(MARGIN, node.x + node.vx));
    node.y = Math.min(height - MARGIN, Math.max(MARGIN, node.y + node.vy));
  }
}
