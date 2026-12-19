import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { priceCart, taxInside, type CartLineInput } from "./pricing";
import { checkQuantity } from "./rules";
import { CartContents } from "@/components/cart/CartContents";
import { WishlistGrid } from "@/components/cart/WishlistGrid";
import { PurchaseActions } from "@/components/shop/PurchaseActions";

const line = (o: Partial<CartLineInput> = {}): CartLineInput => ({ id: "i1", variantId: "v1", slug: "oxford-formal-shirt", name: "Oxford Formal Shirt", brand: "Tantu",
  size: "M", colour: "White", image: null, qty: 1, unitPricePaise: 129900, mrpPaise: 179900, taxPercent: 5, stock: 5, active: true, ...o });

describe("priceCart", () => {
  it("prices in integer paise with inclusive tax and savings", () => {
    const c = priceCart([line({ qty: 2 })]);
    expect(c.subtotalPaise).toBe(259800); expect(c.taxIncludedPaise).toBe(taxInside(259800, 5)); expect(c.savingsPaise).toBe(100000);
    expect(Number.isInteger(c.taxIncludedPaise)).toBe(true); expect(c.canCheckout).toBe(true);
  });
  it("rounds tax to the nearest paisa", () => expect(taxInside(129900, 5)).toBe(6186));
  it("flags sold out, short stock and inactive lines and blocks checkout, excluding them from totals", () => {
    const c = priceCart([line({ id: "a" }), line({ id: "b", stock: 0 }), line({ id: "c", qty: 3, stock: 2 }), line({ id: "d", active: false })]);
    expect(c.lines.map((l) => l.status)).toEqual(["ok", "out_of_stock", "insufficient", "unavailable"]);
    expect(c.lines[2].available).toBe(2); expect(c.subtotalPaise).toBe(129900); expect(c.issues).toBe(3); expect(c.canCheckout).toBe(false);
  });
  it("an empty bag cannot check out", () => expect(priceCart([]).canCheckout).toBe(false));
  it("never exposes raw stock on lines", () => expect(JSON.stringify(priceCart([line()]))).not.toMatch(/"stock"/));
});

describe("checkQuantity", () => {
  const v = { stock: 3, active: true };
  const base = { variant: v, existingQty: 0, add: 1, lineCount: 0, isNewLine: true };
  it("allows a valid add", () => expect(checkQuantity(base)).toEqual({ ok: true, qty: 1 }));
  it("adds to an existing line", () => expect(checkQuantity({ ...base, existingQty: 1, add: 1, isNewLine: false })).toEqual({ ok: true, qty: 2 }));
  it.each([
    [{ variant: null }, 404], [{ variant: { stock: 3, active: false } }, 404], [{ variant: { stock: 0, active: true } }, 409],
    [{ existingQty: 3 }, 409], [{ add: 0 }, 400], [{ add: 1.5 }, 400], [{ lineCount: 20 }, 400],
  ])("rejects %j with %i", (over, status) => {
    const r = checkQuantity({ ...base, ...over } as any);
    expect(r.ok).toBe(false); expect(!r.ok && r.status).toBe(status);
  });
  it("caps a line at ten even with plenty of stock", () => expect(checkQuantity({ ...base, variant: { stock: 50, active: true }, existingQty: 10 }).ok).toBe(false));
  it("names how many are left", () => { const r = checkQuantity({ ...base, existingQty: 2, add: 2, isNewLine: false }); expect(!r.ok && r.message).toBe("Only 3 left in this size."); });
});

describe("CartContents", () => {
  it("shows totals and an enabled checkout link when all lines are fine", () => {
    const out = html(<CartContents initial={priceCart([line()])} />);
    expect(out).toContain("₹1,299"); expect(out).toContain('href="/checkout"'); expect(out).toContain("checked again when you pay");
  });
  it("explains problems and disables checkout", () => {
    const out = html(<CartContents initial={priceCart([line({ stock: 0 })])} />);
    expect(out).toContain("sold out"); expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Proceed to checkout/); expect(out).not.toContain('href="/checkout"');
  });
  it("has an empty state", () => expect(html(<CartContents initial={priceCart([])} />)).toContain("Your bag is empty."));
});

describe("PurchaseActions", () => {
  const p = { productId: "p1", slug: "oxford-formal-shirt", wishlisted: false };
  it("sends signed-out shoppers to sign in and back", () => expect(html(<PurchaseActions {...p} variantId={null} signedIn={false} />)).toContain("/login?next=%2Fproduct%2Foxford-formal-shirt"));
  it("asks for a size first", () => expect(html(<PurchaseActions {...p} variantId={null} signedIn />)).toMatch(/<button[^>]*disabled=""[^>]*>Select a size/));
  it("enables add to bag once a size is chosen", () => expect(html(<PurchaseActions {...p} variantId="v1" signedIn />)).toContain(">Add to bag<"));
  it("reflects the saved state", () => expect(html(<PurchaseActions {...p} wishlisted variantId="v1" signedIn />)).toContain('aria-pressed="true"'));
});

describe("WishlistGrid", () => it("has an empty state", () => expect(html(<WishlistGrid initial={[]} />)).toContain("Nothing saved yet.")));
