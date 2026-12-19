import type { CartView } from "@/domain/cart/pricing";

export interface ShippingConfig { flatPaise: number; freeAbovePaise: number | null }
const nonNegInt = (v: string | undefined) => { const n = Number(v); return v && Number.isInteger(n) && n >= 0 ? n : null; };

/** Shipping comes from configuration, never from the browser. Defaults to zero until you set real rates. */
export const shippingConfigFromEnv = (env: Record<string, string | undefined> = process.env): ShippingConfig =>
  ({ flatPaise: nonNegInt(env.SHIPPING_FLAT_PAISE) ?? 0, freeAbovePaise: nonNegInt(env.FREE_SHIPPING_ABOVE_PAISE) });

export const shippingFor = (subtotalPaise: number, c: ShippingConfig) =>
  c.freeAbovePaise != null && subtotalPaise >= c.freeAbovePaise ? 0 : c.flatPaise;

/**
 * Cart prices already include tax, so tax is shown as a component of the subtotal, not added on top.
 * A coupon reduces the goods, and the tax inside them shrinks in proportion. Free shipping is judged on what the shopper actually pays for the goods.
 * Invariant: total = subtotal - discount + shipping.
 */
export function computeTotals(cart: Pick<CartView, "subtotalPaise" | "taxIncludedPaise"> & { coupon?: { code: string; discountPaise: number } | null }, c: ShippingConfig) {
  const discountPaise = Math.max(0, Math.min(cart.coupon?.discountPaise ?? 0, cart.subtotalPaise));
  const payableGoods = cart.subtotalPaise - discountPaise;
  const taxPaise = cart.subtotalPaise > 0 ? cart.taxIncludedPaise - Math.round((cart.taxIncludedPaise * discountPaise) / cart.subtotalPaise) : 0;
  const shippingPaise = shippingFor(payableGoods, c);
  return { subtotalPaise: cart.subtotalPaise, discountPaise, couponCode: discountPaise > 0 ? cart.coupon?.code ?? null : null, taxPaise, shippingPaise, totalPaise: payableGoods + shippingPaise };
}
export type Totals = ReturnType<typeof computeTotals>;
