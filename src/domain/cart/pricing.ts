export const MAX_QTY_PER_LINE = 10;
export const MAX_LINES = 20;

export type LineStatus = "ok" | "out_of_stock" | "insufficient" | "unavailable";
export interface CartLineInput {
  id: string; variantId: string; slug: string; name: string; brand: string; size: string; colour: string; image: string | null;
  qty: number; unitPricePaise: number; mrpPaise: number; taxPercent: number; stock: number; active: boolean;
}
export interface CartLineView extends Omit<CartLineInput, "stock" | "active"> { lineTotalPaise: number; status: LineStatus; available: number }
export interface CartView {
  lines: CartLineView[]; itemCount: number; subtotalPaise: number; taxIncludedPaise: number; savingsPaise: number;
  issues: number; canCheckout: boolean;
  /** Set by the server when a valid coupon is on the bag. `couponNote` explains why a saved code no longer applies. */
  coupon: { id: string; code: string; discountPaise: number } | null; couponNote: string | null;
}

/** Tax already inside an inclusive price, rounded to the nearest paisa. */
export const taxInside = (inclusivePaise: number, taxPercent: number) => Math.round((inclusivePaise * taxPercent) / (100 + taxPercent));

const statusOf = (i: CartLineInput): LineStatus =>
  !i.active ? "unavailable" : i.stock <= 0 ? "out_of_stock" : i.qty > i.stock ? "insufficient" : "ok";

/**
 * Prices a bag from server-side data only. Client-sent prices never reach this function.
 * Only lines that can be bought today count towards totals; any other line blocks checkout until fixed.
 * Integer paise throughout.
 */
export function priceCart(inputs: CartLineInput[]): CartView {
  const lines: CartLineView[] = inputs.map(({ stock, active, ...i }) => {
    const status = statusOf({ ...i, stock, active });
    return { ...i, status, lineTotalPaise: i.unitPricePaise * i.qty, available: active ? Math.max(0, Math.min(stock, MAX_QTY_PER_LINE)) : 0 };
  });
  const ok = lines.filter((l) => l.status === "ok");
  const issues = lines.length - ok.length;
  return {
    lines, itemCount: lines.reduce((n, l) => n + l.qty, 0),
    subtotalPaise: ok.reduce((n, l) => n + l.lineTotalPaise, 0),
    taxIncludedPaise: ok.reduce((n, l) => n + taxInside(l.lineTotalPaise, l.taxPercent), 0),
    savingsPaise: ok.reduce((n, l) => n + Math.max(0, l.mrpPaise - l.unitPricePaise) * l.qty, 0),
    issues, canCheckout: ok.length > 0 && issues === 0, coupon: null, couponNote: null,
  };
}
