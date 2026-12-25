import type { ArchEdge, ArchNode, NodeKind, Point } from "@/lib/archline";

export const NODE_W = 184;
export const NODE_H = 64;
export const GRID = 20;
const COL_GAP = 120;
const ROW_GAP = 48;
const PAD = 60;

// Left-to-right reading order of a request: who calls, who routes, who serves, who stores, who reacts.
const COLUMN: Record<NodeKind, number> = {
  client: 0,
  cdn: 0.5,
  lb: 1,
  gateway: 1.5,
  service: 2,
  function: 2,
  cache: 3,
  queue: 3,
  ops: 3,
  "event-store": 4,
  database: 4,
  // With an outbox, events flow store → relay → bus, so the bus sits after the relay.
  relay: 4.5,
  "event-bus": 4.75,
  "read-model": 5,
  worker: 5,
};

// Where a node's part in the flow matters more than its kind: read models are stored to their right, and workers stay
// after the events that trigger them when they run as functions.
const ROLE_COLUMN: Record<string, number> = {
  worker: COLUMN.worker,
  "burst-worker": COLUMN.worker,
  fanout: 4.9,
  "read-store": 6,
  "dedicated-read-store": 6,
  "read-store-replica": 7,
  // After the workers that give up on a message.
  "dead-letter": 6,
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const snapTo = (v: number) => Math.round(v / GRID) * GRID;
export const snapPoint = (p: Point): Point => ({ x: snapTo(p.x), y: snapTo(p.y) });

/** Automatic positions (top-left corners) for every node, overridden by manual positions. */
export function layoutNodes(nodes: ArchNode[], manual: Record<string, Point>): Map<string, Point> {
  const columns = new Map<number, ArchNode[]>();
  const columnOf = (n: ArchNode) => ROLE_COLUMN[n.role ?? ""] ?? COLUMN[n.kind] ?? 2;
  const entry = nodes.find((n) => n.role === "api");
  for (const n of nodes) {
    // Under the entry point that counts with them, out of the way of its lines to the stores.
    const c = columnOf(n.role === "rate-limits" && entry ? entry : n);
    columns.set(c, [...(columns.get(c) ?? []), n]);
  }
  const used = [...columns.keys()].sort((a, b) => a - b);
  const tallest = Math.max(1, ...[...columns.values()].map((c) => c.length));
  const fullHeight = tallest * NODE_H + (tallest - 1) * ROW_GAP;

  const pos = new Map<string, Point>();
  used.forEach((col, i) => {
    const list = columns.get(col)!;
    const h = list.length * NODE_H + (list.length - 1) * ROW_GAP;
    const top = PAD + (fullHeight - h) / 2;
    list.forEach((n, row) => {
      pos.set(n.id, snapPoint({ x: PAD + i * (NODE_W + COL_GAP), y: top + row * (NODE_H + ROW_GAP) }));
    });
  });
  for (const n of nodes) if (manual[n.id]) pos.set(n.id, manual[n.id]);
  return pos;
}

export function bounds(pos: Map<string, Point>): Rect {
  if (!pos.size) return { x: 0, y: 0, w: 800, h: 400 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pos.values()) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + NODE_W);
    maxY = Math.max(maxY, p.y + NODE_H);
  }
  const x = snapTo(minX - PAD) - GRID, y = snapTo(minY - PAD) - GRID;
  return { x, y, w: snapTo(maxX + PAD) + GRID - x, h: snapTo(maxY + PAD) + GRID - y };
}

type XY = [number, number];

export interface RoutedEdge {
  edge: ArchEdge;
  d: string;
  label: { text: string; full: string; rect: Rect } | null;
}

const LABEL_MAX = 28;
const CHAR_W = 6.1;
const LABEL_H = 16;

function cubic(p0: XY, p1: XY, p2: XY, p3: XY, t: number): XY {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

const overlaps = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/**
 * Routes each edge as a curve between facing sides of its boxes, then places its label at the first
 * point along the curve where it touches neither a box nor another label. A label with no free spot
 * is left off the canvas (it stays readable in the node details).
 */
export function routeEdges(edges: ArchEdge[], pos: Map<string, Point>): RoutedEdge[] {
  const boxes: Rect[] = [...pos.values()].map((p) => ({ x: p.x, y: p.y, w: NODE_W, h: NODE_H }));
  const placed: Rect[] = [];

  // Fan out parallel edges between the same pair of nodes.
  const pairCount = new Map<string, number>();
  const pairKey = (e: ArchEdge) => [e.from, e.to].sort().join("|");
  for (const e of edges) pairCount.set(pairKey(e), (pairCount.get(pairKey(e)) ?? 0) + 1);
  const pairSeen = new Map<string, number>();

  const out: RoutedEdge[] = [];
  for (const edge of edges) {
    const a = pos.get(edge.from), b = pos.get(edge.to);
    if (!a || !b) continue;
    const key = pairKey(edge);
    const idx = pairSeen.get(key) ?? 0;
    pairSeen.set(key, idx + 1);
    const spread = (idx - ((pairCount.get(key) ?? 1) - 1) / 2) * 14;

    const acx = a.x + NODE_W / 2, acy = a.y + NODE_H / 2, bcx = b.x + NODE_W / 2, bcy = b.y + NODE_H / 2;
    const dx = bcx - acx, dy = bcy - acy;
    let p0: XY, p3: XY, p1: XY, p2: XY;
    if (Math.abs(dx) >= NODE_W * 0.75) {
      const s = Math.sign(dx);
      p0 = [s > 0 ? a.x + NODE_W : a.x, acy + spread];
      p3 = [s > 0 ? b.x : b.x + NODE_W, bcy + spread];
      const k = Math.max(50, Math.abs(p3[0] - p0[0]) / 2);
      p1 = [p0[0] + s * k, p0[1]];
      p2 = [p3[0] - s * k, p3[1]];
    } else {
      const s = Math.sign(dy) || 1;
      p0 = [acx + spread, s > 0 ? a.y + NODE_H : a.y];
      p3 = [bcx + spread, s > 0 ? b.y : b.y + NODE_H];
      const k = Math.max(30, Math.abs(p3[1] - p0[1]) / 2);
      p1 = [p0[0], p0[1] + s * k];
      p2 = [p3[0], p3[1] - s * k];
    }
    const d = `M${p0[0]},${p0[1]} C${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`;

    let label: RoutedEdge["label"] = null;
    if (edge.label) {
      const text = edge.label.length > LABEL_MAX ? `${edge.label.slice(0, LABEL_MAX - 1)}…` : edge.label;
      const w = text.length * CHAR_W + 12;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78]) {
        const [cx, cy] = cubic(p0, p1, p2, p3, t);
        for (const nudge of [0, -LABEL_H, LABEL_H]) {
          const rect = { x: cx - w / 2, y: cy - LABEL_H / 2 + nudge, w, h: LABEL_H };
          if (boxes.some((r) => overlaps(rect, r, 4)) || placed.some((r) => overlaps(rect, r, 2))) continue;
          label = { text, full: edge.label, rect };
          break;
        }
        if (label) break;
      }
      if (label) placed.push(label.rect);
    }
    out.push({ edge, d, label });
  }
  return out;
}

/** Splits a node label into at most two lines that fit inside the box. */
export function wrapLabel(label: string, maxChars = 18): string[] {
  if (label.length <= maxChars) return [label];
  const words = label.split(/(?<=[\s\-_/])/);
  const lines: string[] = [""];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    if ((cur + w).length <= maxChars || !cur) lines[lines.length - 1] = cur + w;
    else lines.push(w);
  }
  const fit = lines.map((l) => l.trim()).filter(Boolean);
  const two = fit.slice(0, 2).map((l) => (l.length > maxChars ? `${l.slice(0, maxChars - 1)}…` : l));
  if (fit.length > 2) two[1] = `${two[1].slice(0, maxChars - 1)}…`;
  return two;
}
