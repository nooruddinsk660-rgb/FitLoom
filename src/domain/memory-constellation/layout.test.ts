import { describe, expect, it } from "vitest";
import type { MemoryItem } from "@/domain/memory-controls/model";
import { buildConstellation, VIEW_HEIGHT, VIEW_WIDTH } from "./layout";

const item = (id: number, kind: string, overrides: Partial<MemoryItem> = {}): MemoryItem => ({
  id,
  text: `Memory ${id}`,
  kind,
  status: "current",
  when: null,
  quote: null,
  ...overrides,
});

describe("buildConstellation", () => {
  it("returns an empty field with no invented nodes or edges when memory is empty", () => {
    const out = buildConstellation([]);
    expect(out.nodes).toEqual([]);
    expect(out.edges).toEqual([]);
    expect(out.axes).toHaveLength(4);
  });

  it("is deterministic and keeps every node strictly inside the frame", () => {
    const items = [
      item(1, "pref", { when: "2026-12-01T10:00:00Z" }),
      item(2, "pref", { when: "2026-12-02T10:00:00Z" }),
      item(3, "detail", { when: "2026-12-02T12:00:00Z", status: "clash" }),
      item(4, "plan"),
      item(5, "people"),
    ];
    const a = buildConstellation(items);
    const b = buildConstellation(items);
    expect(a).toEqual(b);
    expect(a.nodes).toHaveLength(5);
    for (const n of a.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(40);
      expect(n.x).toBeLessThanOrEqual(VIEW_WIDTH - 40);
      expect(n.y).toBeGreaterThanOrEqual(36);
      expect(n.y).toBeLessThanOrEqual(VIEW_HEIGHT - 36);
    }
    expect(a.nodes.find((n) => n.id === 3)?.clash).toBe(true);
    expect(a.nodes.find((n) => n.id === 1)?.clash).toBe(false);
  });

  it("creates only honest same_kind and same_day edges between existing nodes", () => {
    const items = [
      item(1, "pref", { when: "2026-12-05T09:00:00Z" }),
      item(2, "pref", { when: "2026-12-06T09:00:00Z" }),
      item(3, "detail", { when: "2026-12-05T18:00:00Z" }),
    ];
    const out = buildConstellation(items);
    const ids = new Set(out.nodes.map((n) => n.id));
    for (const e of out.edges) {
      expect(ids.has(e.from)).toBe(true);
      expect(ids.has(e.to)).toBe(true);
      expect(["same_kind", "same_day"]).toContain(e.reason);
    }
    expect(out.edges.some((e) => e.reason === "same_kind")).toBe(true);
    expect(out.edges.some((e) => e.reason === "same_day")).toBe(true);
  });

  it("filters cleanly by kind without dangling edges", () => {
    const items = [
      item(1, "pref", { when: "2026-12-05T09:00:00Z" }),
      item(2, "pref", { when: "2026-12-06T09:00:00Z" }),
      item(3, "detail", { when: "2026-12-05T18:00:00Z" }),
    ];
    const out = buildConstellation(items, "pref");
    expect(out.nodes.map((n) => n.id).sort()).toEqual([1, 2]);
    expect(out.edges.every((e) => e.reason === "same_kind")).toBe(true);
  });

  it("spreads many items in one quadrant without exact overlap", () => {
    const items = Array.from({ length: 12 }, (_, i) => item(i + 1, "pref"));
    const out = buildConstellation(items);
    const coords = new Set(out.nodes.map((n) => `${n.x}:${n.y}`));
    expect(coords.size).toBe(12);
  });
});
