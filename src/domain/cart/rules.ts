import { MAX_LINES, MAX_QTY_PER_LINE } from "./pricing";

export type QtyCheck = { ok: true; qty: number } | { ok: false; status: number; message: string };

/** One rule set for adding to the bag and for changing a quantity. */
export function checkQuantity(i: { variant: { stock: number; active: boolean } | null; existingQty: number; add: number; lineCount: number; isNewLine: boolean }): QtyCheck {
  if (!Number.isInteger(i.add) || i.add < 1) return { ok: false, status: 400, message: "Quantity must be at least 1." };
  if (!i.variant || !i.variant.active) return { ok: false, status: 404, message: "This item is no longer available." };
  if (i.variant.stock <= 0) return { ok: false, status: 409, message: "This size is sold out." };
  if (i.isNewLine && i.lineCount >= MAX_LINES) return { ok: false, status: 400, message: "Your bag is full. Remove an item to add another." };
  const qty = i.existingQty + i.add;
  if (qty > MAX_QTY_PER_LINE) return { ok: false, status: 409, message: `You can buy up to ${MAX_QTY_PER_LINE} of an item at a time.` };
  if (qty > i.variant.stock) return { ok: false, status: 409, message: `Only ${i.variant.stock} left in this size.` };
  return { ok: true, qty };
}
