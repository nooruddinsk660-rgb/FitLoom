import type { Outcome } from "@/domain/fit-engine/types";

export type WardrobeKind = "owned" | "wishlist" | "history";
export type WardrobeTab = "all" | WardrobeKind;

export interface WardrobeItem {
  id: string;
  kind: WardrobeKind;
  name: string;
  brand: string;
  size: string | null;
  colour: string | null;
  image: string | null;
  href: string;
  outcome: Outcome | null;
  note: string | null;
  when: string | null;
  orderId: string | null;
  inStock: boolean | null;
}

export interface RawOwnedItem {
  id: string;
  orderId: string;
  slug: string;
  productName: string;
  brand: string;
  size: string;
  colour: string;
  createdAt: Date | string;
  image?: string | null;
  feedback?: { outcome: string; note: string | null } | null;
}

export interface RawWishlistItem {
  id: string;
  productSlug: string;
  name: string;
  brand: string;
  colour: string | null;
  image: string | null;
  inStock: boolean;
  createdAt: Date | string;
}

export interface RawHistoryItem {
  id: string;
  orderItemId: string | null;
  brand: string;
  size: string;
  outcome: string;
  note: string | null;
  productSlug: string | null;
  createdAt: Date | string;
}

export interface WardrobeSummary {
  total: number;
  owned: number;
  wishlist: number;
  history: number;
  kept: number;
  tight: number;
  loose: number;
}

export interface WardrobeView {
  items: WardrobeItem[];
  summary: WardrobeSummary;
}

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);
const asOutcome = (v: string | null | undefined): Outcome | null =>
  v === "kept" || v === "too_tight" || v === "too_loose" ? v : null;

export const WARDROBE_TABS: ReadonlyArray<{ id: WardrobeTab; label: string }> = [
  { id: "all", label: "Everything" },
  { id: "owned", label: "Owned" },
  { id: "wishlist", label: "Wishlist" },
  { id: "history", label: "Fit history" },
];

export const OUTCOME_LABEL: Record<Outcome, { symbol: string; label: string }> = {
  kept: { symbol: "✓", label: "Fits well" },
  too_tight: { symbol: "!", label: "Too tight" },
  too_loose: { symbol: "○", label: "Too loose" },
};

/**
 * Pure Wardrobe Room builder (S3).
 * Combines real PAID order items, real wishlist saves, and standalone fit feedback (no double counting).
 * Never invents garments, colours, or fit outcomes.
 */
export function buildWardrobe(input: {
  owned: readonly RawOwnedItem[];
  wishlist: readonly RawWishlistItem[];
  history: readonly RawHistoryItem[];
}): WardrobeView {
  const items: WardrobeItem[] = [];

  for (const o of input.owned) {
    items.push({
      id: `owned:${o.id}`,
      kind: "owned",
      name: o.productName,
      brand: o.brand,
      size: o.size,
      colour: o.colour || null,
      image: o.image ?? null,
      href: o.slug ? `/product/${o.slug}` : `/orders/${o.orderId}`,
      outcome: asOutcome(o.feedback?.outcome),
      note: o.feedback?.note ?? null,
      when: iso(o.createdAt),
      orderId: o.orderId,
      inStock: null,
    });
  }

  for (const w of input.wishlist) {
    items.push({
      id: `wish:${w.id}`,
      kind: "wishlist",
      name: w.name,
      brand: w.brand,
      size: null,
      colour: w.colour,
      image: w.image,
      href: `/product/${w.productSlug}`,
      outcome: null,
      note: null,
      when: iso(w.createdAt),
      orderId: null,
      inStock: w.inStock,
    });
  }

  // Only include standalone self-reported entries; order-linked feedback is already attached to `owned`.
  for (const h of input.history) {
    if (h.orderItemId) continue;
    items.push({
      id: `hist:${h.id}`,
      kind: "history",
      name: `${h.brand} (${h.size})`,
      brand: h.brand,
      size: h.size,
      colour: null,
      image: null,
      href: h.productSlug ? `/product/${h.productSlug}` : "/fit-passport",
      outcome: asOutcome(h.outcome),
      note: h.note,
      when: iso(h.createdAt),
      orderId: null,
      inStock: null,
    });
  }

  items.sort((a, b) => {
    const ta = a.when ? Date.parse(a.when) : 0;
    const tb = b.when ? Date.parse(b.when) : 0;
    return tb - ta || a.id.localeCompare(b.id);
  });

  const summary: WardrobeSummary = {
    total: items.length,
    owned: items.filter((i) => i.kind === "owned").length,
    wishlist: items.filter((i) => i.kind === "wishlist").length,
    history: items.filter((i) => i.kind === "history").length,
    kept: items.filter((i) => i.outcome === "kept").length,
    tight: items.filter((i) => i.outcome === "too_tight").length,
    loose: items.filter((i) => i.outcome === "too_loose").length,
  };

  return { items, summary };
}

export function filterWardrobe(items: readonly WardrobeItem[], tab: WardrobeTab): WardrobeItem[] {
  return tab === "all" ? [...items] : items.filter((i) => i.kind === tab);
}
