import type { MemoryItem, MemoryKind } from "@/domain/memory-controls/model";

export interface ConstellationNode {
  id: number;
  x: number; // 0..1000 SVG coordinate space
  y: number;
  radius: number;
  kind: string;
  clash: boolean;
  ring: number;
  item: MemoryItem;
}

export type EdgeReason = "same_kind" | "same_day";

export interface ConstellationEdge {
  from: number;
  to: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  reason: EdgeReason;
}

export interface ConstellationAxis {
  kind: Exclude<MemoryKind, "all">;
  label: string;
  angleDeg: number;
  labelX: number;
  labelY: number;
}

export interface ConstellationLayout {
  width: number;
  height: number;
  cx: number;
  cy: number;
  rings: number[];
  axes: ConstellationAxis[];
  nodes: ConstellationNode[];
  edges: ConstellationEdge[];
}

export const VIEW_WIDTH = 720;
export const VIEW_HEIGHT = 480;
export const CX = VIEW_WIDTH / 2;
export const CY = VIEW_HEIGHT / 2;
export const RINGS = [76, 134, 192] as const;

const QUADRANT_DEF: ReadonlyArray<{ kind: Exclude<MemoryKind, "all">; label: string; angleDeg: number }> = [
  { kind: "pref", label: "Preferences", angleDeg: -135 }, // top-left
  { kind: "plan", label: "Plans", angleDeg: -45 },        // top-right
  { kind: "detail", label: "Details", angleDeg: 135 },    // bottom-left
  { kind: "people", label: "People", angleDeg: 45 },      // bottom-right
];

const knownKind = (k: string): Exclude<MemoryKind, "all"> =>
  k === "pref" || k === "plan" || k === "detail" || k === "people" ? k : "detail";

const toRad = (deg: number) => (deg * Math.PI) / 180;
const round = (n: number) => Math.round(n * 10) / 10;

const dayKey = (iso: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
};

/**
 * Deterministic tailor's-pattern layout for real MemoryItem entries.
 * - Never invents nodes, scores or connections.
 * - Places each memory inside its real `kind` quadrant across concentric rings.
 * - Connects nodes only when they share a real fact: same `kind` (spine) or same calendar day (`when`).
 */
export function buildConstellation(items: readonly MemoryItem[], filter: MemoryKind = "all"): ConstellationLayout {
  const axes: ConstellationAxis[] = QUADRANT_DEF.map((q) => {
    const r = 214;
    return {
      kind: q.kind,
      label: q.label,
      angleDeg: q.angleDeg,
      labelX: round(CX + Math.cos(toRad(q.angleDeg)) * r),
      labelY: round(CY + Math.sin(toRad(q.angleDeg)) * r),
    };
  });

  const visible = filter === "all" ? items : items.filter((m) => knownKind(m.kind) === filter);
  if (visible.length === 0) {
    return { width: VIEW_WIDTH, height: VIEW_HEIGHT, cx: CX, cy: CY, rings: [...RINGS], axes, nodes: [], edges: [] };
  }

  // Group strictly by real kind, preserving chronological recency (newest inner ring) or ID order.
  const buckets = new Map<Exclude<MemoryKind, "all">, MemoryItem[]>();
  for (const m of visible) {
    const k = knownKind(m.kind);
    const list = buckets.get(k);
    if (list) list.push(m);
    else buckets.set(k, [m]);
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => {
      const ta = a.when ? Date.parse(a.when) : 0;
      const tb = b.when ? Date.parse(b.when) : 0;
      if (ta !== tb) return tb - ta;
      return a.id - b.id;
    });
  }

  const nodes: ConstellationNode[] = [];
  const edges: ConstellationEdge[] = [];
  const byId = new Map<number, ConstellationNode>();

  for (const q of QUADRANT_DEF) {
    const list = buckets.get(q.kind);
    if (!list || list.length === 0) continue;

    // Distribute items across the 3 rings cleanly within +/- 34° of quadrant center so quadrants never collide.
    const perRing = Math.max(2, Math.ceil(list.length / RINGS.length));
    const kindNodes: ConstellationNode[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const ringIdx = Math.min(RINGS.length - 1, Math.floor(i / perRing));
      const posInRing = i - ringIdx * perRing;
      const countInRing = Math.min(perRing, list.length - ringIdx * perRing);
      const spread = countInRing === 1 ? 0 : Math.min(62, (countInRing - 1) * 20);
      const angle = q.angleDeg - spread / 2 + (countInRing === 1 ? 0 : (posInRing / (countInRing - 1)) * spread);
      const r = RINGS[ringIdx] + (countInRing > 4 && posInRing % 2 === 1 ? 18 : 0);
      const x = round(Math.min(VIEW_WIDTH - 40, Math.max(40, CX + Math.cos(toRad(angle)) * r)));
      const y = round(Math.min(VIEW_HEIGHT - 36, Math.max(36, CY + Math.sin(toRad(angle)) * r)));
      const node: ConstellationNode = {
        id: item.id,
        x,
        y,
        radius: item.status === "clash" ? 13 : 11,
        kind: q.kind,
        clash: item.status === "clash",
        ring: ringIdx,
        item,
      };
      nodes.push(node);
      kindNodes.push(node);
      byId.set(node.id, node);
    }

    // Honest same_kind edges chaining items sequentially along the quadrant.
    for (let i = 1; i < kindNodes.length; i++) {
      const prev = kindNodes[i - 1];
      const cur = kindNodes[i];
      edges.push({ from: prev.id, to: cur.id, x1: prev.x, y1: prev.y, x2: cur.x, y2: cur.y, reason: "same_kind" });
    }
  }

  // Honest same_day edges linking memories recorded on the same real calendar date across different kinds.
  const byDay = new Map<string, ConstellationNode[]>();
  for (const n of nodes) {
    const dk = dayKey(n.item.when);
    if (!dk) continue;
    const list = byDay.get(dk);
    if (list) list.push(n);
    else byDay.set(dk, [n]);
  }
  const seen = new Set(edges.map((e) => `${Math.min(e.from, e.to)}:${Math.max(e.from, e.to)}`));
  for (const list of byDay.values()) {
    if (list.length < 2) continue;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      if (a.kind === b.kind) continue;
      const key = `${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ from: a.id, to: b.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y, reason: "same_day" });
    }
  }

  return { width: VIEW_WIDTH, height: VIEW_HEIGHT, cx: CX, cy: CY, rings: [...RINGS], axes, nodes, edges };
}
