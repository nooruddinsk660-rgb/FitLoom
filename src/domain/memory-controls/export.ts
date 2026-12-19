export interface ExportInput {
  user: { id: string; email: string; name: string | null; createdAt: Date; personalisationConsent: boolean };
  fitProfile: Record<string, unknown> | null;
  fitFeedback: Record<string, unknown>[];
  wishlist: { productName: string; slug: string; savedAt: Date }[];
  orders: { id: string; status: string; createdAt: Date; subtotalPaise: number; taxPaise: number; shippingPaise: number; totalPaise: number; shippingAddress: unknown;
    items: { productName: string; brand: string; size: string; colour: string; qty: number; unitPricePaise: number }[] }[];
  activity: { action: string; summary: string; createdAt: Date }[];
  reviews?: { product: string; rating: number; title: string | null; body: string | null; size: string; status: string; displayName: string; writtenAt: Date }[];
  memory: unknown | null; memoryError: string | null; now: Date;
}
const iso = (d: Date) => d.toISOString();

/**
 * The shopper's own copy of what FitLoom holds. Built from an explicit allow-list, so a new database column
 * (a password hash, an internal flag) can never leak into an export by accident.
 */
export function buildExport(i: ExportInput) {
  return {
    schema: "fitloom.export.v1", exportedAt: iso(i.now),
    account: { id: i.user.id, email: i.user.email, name: i.user.name, createdAt: iso(i.user.createdAt), personalisationConsent: i.user.personalisationConsent },
    fitPassport: i.fitProfile, fitFeedback: i.fitFeedback,
    wishlist: i.wishlist.map((w) => ({ product: w.productName, slug: w.slug, savedAt: iso(w.savedAt) })),
    orders: i.orders.map((o) => ({ id: o.id, status: o.status, placedAt: iso(o.createdAt), subtotalPaise: o.subtotalPaise, taxIncludedPaise: o.taxPaise, shippingPaise: o.shippingPaise,
      totalPaise: o.totalPaise, deliveryAddress: o.shippingAddress, items: o.items })),
    reviews: (i.reviews ?? []).map((r) => ({ ...r, writtenAt: iso(r.writtenAt) })),
    memoryActivity: i.activity.map((a) => ({ action: a.action, detail: a.summary, at: iso(a.createdAt) })),
    shoppingMemory: { available: i.memory !== null, data: i.memory, error: i.memoryError },
    notes: ["Orders and payment records are kept for tax and accounting even if you erase your other data.", "Amounts are in paise (100 paise = 1 rupee)."],
  };
}
export const exportFilename = (now: Date) => `fitloom-data-${now.toISOString().slice(0, 10)}.json`;
