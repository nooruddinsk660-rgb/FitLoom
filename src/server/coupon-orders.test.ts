import { beforeEach, describe, expect, it } from "vitest";
import type { CouponRecord } from "@/domain/coupons/model";
import { MemoryStore } from "./memory-store.test-util";
import { CouponError, placeOrder, releaseOrder, settlePayment, type NewOrder } from "./orders-core";

const NOW = new Date("2026-12-20T10:00:00Z");
const coupon = (over: Partial<CouponRecord> = {}): CouponRecord => ({ id: "c1", code: "WELCOME10", kind: "PERCENT", value: 10, maxDiscountPaise: null, minSubtotalPaise: 0,
  startsAt: null, endsAt: null, usageLimit: null, perUserLimit: 1, active: true, ...over });
const item = { variantId: "v1", productName: "Oxford Shirt", brand: "Tantu", slug: "oxford", size: "M", colour: "White", qty: 1, unitPricePaise: 100_000, taxPercent: 5 };
const input = (userId: string, over: Partial<NewOrder> = {}): NewOrder => ({ userId, subtotalPaise: 100_000, taxPaise: 4_286, shippingPaise: 0, totalPaise: 90_000, discountPaise: 10_000,
  coupon: { id: "c1", code: "WELCOME10" }, shippingAddress: {}, expiresAt: new Date(NOW.getTime() + 900_000), items: [item], ...over });
const reason = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof CouponError ? e.reason : `other:${(e as Error).message}`; } };

let store: MemoryStore;
beforeEach(() => { store = new MemoryStore(); store.stock.set("v1", 5); store.coupons.set("c1", coupon()); });

describe("placeOrder with a coupon", () => {
  it("stores the discount on the order and records one live redemption", async () => {
    const o = await placeOrder(store, input("u1"), NOW);
    expect(o).toMatchObject({ discountPaise: 10_000, couponCode: "WELCOME10", totalPaise: 90_000 });
    expect(store.redemptions).toEqual([{ couponId: "c1", orderId: o.id, userId: "u1", discountPaise: 10_000, released: false }]);
    expect(store.stock.get("v1")).toBe(4);
  });
  it("leaves orders without a coupon untouched", async () => {
    const o = await placeOrder(store, input("u1", { coupon: null, discountPaise: 0, totalPaise: 100_000 }), NOW);
    expect(o).toMatchObject({ discountPaise: 0, couponCode: null });
    expect(store.redemptions).toHaveLength(0);
  });
  it("enforces the total usage limit and rolls the stock hold back", async () => {
    store.coupons.set("c1", coupon({ usageLimit: 1 }));
    await placeOrder(store, input("u1"), NOW);
    expect(await reason(placeOrder(store, input("u2"), NOW))).toBe("limit_reached");
    expect(store.stock.get("v1")).toBe(4);
    expect(store.orders.size).toBe(1);
  });
  it("enforces the per-shopper limit", async () => {
    await placeOrder(store, input("u1"), NOW);
    expect(await reason(placeOrder(store, input("u1"), NOW))).toBe("already_used");
    expect(await reason(placeOrder(store, input("u2"), NOW))).toBe("ok");
  });
  it("refuses a discount that no longer matches the rules, so a stale bag cannot underpay", async () => {
    expect(await reason(placeOrder(store, input("u1", { discountPaise: 50_000, totalPaise: 50_000 }), NOW))).toBe("changed");
    expect(store.stock.get("v1")).toBe(5);
    expect(store.redemptions).toHaveLength(0);
  });
  it("re-checks that the coupon is still live at the moment of purchase", async () => {
    store.coupons.set("c1", coupon({ active: false }));
    expect(await reason(placeOrder(store, input("u1"), NOW))).toBe("inactive");
    store.coupons.set("c1", coupon({ endsAt: new Date("2026-12-19T00:00:00Z") }));
    expect(await reason(placeOrder(store, input("u1"), NOW))).toBe("expired");
    store.coupons.delete("c1");
    expect(await reason(placeOrder(store, input("u1"), NOW))).toBe("not_found");
    expect(store.stock.get("v1")).toBe(5);
  });
});

describe("giving a code back", () => {
  it("an abandoned or replaced checkout frees the code for the shopper and for others", async () => {
    store.coupons.set("c1", coupon({ usageLimit: 1 }));
    const a = await placeOrder(store, input("u1"), NOW);
    expect(await reason(placeOrder(store, input("u2"), NOW))).toBe("limit_reached");
    await releaseOrder(store, a.id, "EXPIRED");
    expect(store.redemptions[0].released).toBe(true);
    expect(await reason(placeOrder(store, input("u2"), NOW))).toBe("ok");
  });
  it("releasing twice is harmless", async () => {
    const a = await placeOrder(store, input("u1"), NOW);
    await releaseOrder(store, a.id, "CANCELLED"); await releaseOrder(store, a.id, "CANCELLED");
    expect(store.redemptions.filter((r) => !r.released)).toHaveLength(0);
    expect(store.stock.get("v1")).toBe(5);
  });
  it("a paid order keeps its redemption", async () => {
    const a = await placeOrder(store, input("u1"), NOW);
    await store.setRazorpayOrderId(a.id, "order_1");
    expect((await settlePayment(store, { razorpayOrderId: "order_1", paymentId: "p1", amountPaise: 90_000, currency: "INR", now: NOW })).result).toBe("paid");
    expect(store.redemptions[0].released).toBe(false);
  });
  it("a late payment counts the redemption again: the shopper paid the discounted price in good faith", async () => {
    const a = await placeOrder(store, input("u1"), NOW);
    await store.setRazorpayOrderId(a.id, "order_1");
    await releaseOrder(store, a.id, "EXPIRED");
    expect((await settlePayment(store, { razorpayOrderId: "order_1", paymentId: "p1", amountPaise: 90_000, currency: "INR", now: NOW })).result).toBe("paid_late");
    expect(store.redemptions[0].released).toBe(false);
  });
  it("a late payment that must be refunded does not use up the code", async () => {
    store.stock.set("v1", 1);
    const a = await placeOrder(store, input("u1"), NOW);
    await store.setRazorpayOrderId(a.id, "order_1");
    await releaseOrder(store, a.id, "EXPIRED");
    await placeOrder(store, input("u2"), NOW); // takes the last unit
    expect((await settlePayment(store, { razorpayOrderId: "order_1", paymentId: "p1", amountPaise: 90_000, currency: "INR", now: NOW })).result).toBe("refund_required");
    expect(store.redemptions.find((r) => r.userId === "u1")!.released).toBe(true);
  });
});
