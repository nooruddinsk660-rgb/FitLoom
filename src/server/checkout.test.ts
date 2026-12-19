import { beforeEach, describe, expect, it, vi } from "vitest";
import { priceCart, type CartLineInput } from "@/domain/cart/pricing";
import { AddressInput } from "@/domain/checkout/address";
import { hmacHex, verifyPaymentSignature, verifyWebhookSignature } from "@/domain/checkout/signatures";
import { statusCopy } from "@/domain/checkout/status";
import { computeTotals, shippingConfigFromEnv, shippingFor } from "@/domain/checkout/totals";
import { cancelCheckout, confirmPayment, handleWebhook, releaseAllExpired, startCheckout, type CheckoutDeps } from "./checkout";
import { MemoryStore } from "./memory-store.test-util";
import { placeOrder, releaseExpired, releaseOrder, settlePayment, StockError } from "./orders-core";

const KEY = "key_secret", WH = "wh_secret";
const NOW = new Date("2026-12-11T10:00:00Z");
const address = AddressInput.parse({ fullName: "Asha Rao", phone: "+91 98765 43210", line1: "12 Park Street", city: "Kolkata", state: "West Bengal", pincode: "700016" });
const line = (o: Partial<CartLineInput> = {}): CartLineInput => ({ id: "i1", variantId: "v1", slug: "oxford", name: "Oxford Shirt", brand: "Tantu", size: "M", colour: "White", image: null,
  qty: 1, unitPricePaise: 129900, mrpPaise: 179900, taxPercent: 5, stock: 5, active: true, ...o });

let store: MemoryStore, lines: CartLineInput[], createOrder: ReturnType<typeof vi.fn>, refund: ReturnType<typeof vi.fn>;
const deps = (): CheckoutDeps => ({ store, getCart: async () => priceCart(lines), shipping: { flatPaise: 9900, freeAbovePaise: 200000 }, now: () => NOW, ttlMs: 15 * 60_000,
  payments: { keyId: "key_id", keySecret: KEY, webhookSecret: WH, createOrder, refund } });
const user = { id: "u1", name: "Asha", email: "a@b.in" };
const status = async (e: unknown) => (e as Response).status;

beforeEach(() => {
  store = new MemoryStore(); store.stock.set("v1", 5); store.stock.set("v2", 1); store.cart.set("u1", new Set(["v1", "v2"]));
  lines = [line()];
  createOrder = vi.fn().mockResolvedValue("order_rzp1"); refund = vi.fn().mockResolvedValue(undefined);
});

describe("address", () => {
  it("normalises Indian mobile numbers", () => expect(address.phone).toBe("9876543210"));
  it.each([["phone", "12345"], ["pincode", "012345"], ["state", "Atlantis"], ["line1", "x"]])("rejects bad %s", (k, v) => expect(() => AddressInput.parse({ ...address, [k]: v })).toThrow());
});

describe("startCheckout expected total", () => {
  it("refuses, and holds no stock, when the total on screen is no longer the real total", async () => {
    const e = await startCheckout(deps(), user, address, 100_000).catch((x) => x);
    expect((e as Response).status).toBe(409);
    expect(((await (e as Response).json()) as { error: string }).error).toContain("The total changed from ₹1,000 to ₹1,398");
    expect(store.stock.get("v1")).toBe(5);
    expect(createOrder).not.toHaveBeenCalled();
  });
  it("proceeds when the shown total matches, and when none is sent", async () => {
    expect((await startCheckout(deps(), user, address, 139_800)).amountPaise).toBe(139_800);
    expect((await startCheckout(deps(), user, address)).amountPaise).toBe(139_800);
  });
});

describe("totals", () => {
  it("adds shipping on top of the tax-inclusive subtotal, free above the threshold", () => {
    const cfg = { flatPaise: 9900, freeAbovePaise: 200000 };
    expect(computeTotals({ subtotalPaise: 129900, taxIncludedPaise: 6186 }, cfg)).toEqual({ subtotalPaise: 129900, discountPaise: 0, couponCode: null, taxPaise: 6186, shippingPaise: 9900, totalPaise: 139800 });
    expect(shippingFor(200000, cfg)).toBe(0);
  });
  it("defaults to no charge and ignores junk config", () => {
    expect(shippingConfigFromEnv({})).toEqual({ flatPaise: 0, freeAbovePaise: null });
    expect(shippingConfigFromEnv({ SHIPPING_FLAT_PAISE: "-5", FREE_SHIPPING_ABOVE_PAISE: "abc" })).toEqual({ flatPaise: 0, freeAbovePaise: null });
  });
});

describe("signatures", () => {
  it("accepts only the correct HMAC", () => {
    const sig = hmacHex(KEY, "order_1|pay_1");
    expect(verifyPaymentSignature("order_1", "pay_1", sig, KEY)).toBe(true);
    expect(verifyPaymentSignature("order_1", "pay_2", sig, KEY)).toBe(false);
    expect(verifyPaymentSignature("order_1", "pay_1", sig, "other")).toBe(false);
    expect(verifyPaymentSignature("order_1", "pay_1", "", KEY)).toBe(false);
    expect(verifyPaymentSignature("order_1", "pay_1", null, KEY)).toBe(false);
    expect(verifyWebhookSignature("{}", hmacHex(WH, "{}"), WH)).toBe(true);
    expect(verifyWebhookSignature("{ }", hmacHex(WH, "{}"), WH)).toBe(false);
  });
});

describe("stock reservation", () => {
  const items = (id: string, qty: number) => [{ variantId: id, productName: id, brand: "B", slug: id, size: "M", colour: "W", qty, unitPricePaise: 100, taxPercent: 5 }];
  const base = { userId: "u1", subtotalPaise: 100, taxPaise: 5, shippingPaise: 0, totalPaise: 100, shippingAddress: {}, expiresAt: new Date(NOW.getTime() + 1000) };
  it("reserves on success", async () => { await placeOrder(store, { ...base, items: items("v1", 2) }); expect(store.stock.get("v1")).toBe(3); });
  it("rolls back every line when one is short", async () => {
    await expect(placeOrder(store, { ...base, items: [...items("v1", 2), ...items("v2", 2)] })).rejects.toBeInstanceOf(StockError);
    expect(store.stock.get("v1")).toBe(5); expect(store.stock.get("v2")).toBe(1); expect(store.orders.size).toBe(0);
  });
  it("gives the last unit to only one shopper", async () => {
    const r = await Promise.allSettled([placeOrder(store, { ...base, items: items("v2", 1) }), placeOrder(store, { ...base, userId: "u2", items: items("v2", 1) })]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1); expect(store.stock.get("v2")).toBe(0);
  });
  it("restores stock exactly once, however often release runs", async () => {
    const o = await placeOrder(store, { ...base, items: items("v1", 2) });
    expect(await releaseOrder(store, o.id, "CANCELLED")).toBe(true);
    expect(await releaseOrder(store, o.id, "CANCELLED")).toBe(false);
    expect(store.stock.get("v1")).toBe(5);
  });
  it("releases only expired holds", async () => {
    const a = await placeOrder(store, { ...base, expiresAt: new Date(NOW.getTime() - 1), items: items("v1", 1) });
    const b = await placeOrder(store, { ...base, expiresAt: new Date(NOW.getTime() + 60_000), items: items("v1", 1) });
    expect(await releaseExpired(store, NOW)).toBe(1);
    expect(store.orders.get(a.id)!.status).toBe("EXPIRED"); expect(store.orders.get(b.id)!.status).toBe("PENDING_PAYMENT"); expect(store.stock.get("v1")).toBe(4);
  });
});

describe("startCheckout", () => {
  it("reserves stock, creates a Razorpay order for the server-computed total and returns the payload", async () => {
    const r = await startCheckout(deps(), user, address);
    expect(createOrder).toHaveBeenCalledWith({ amountPaise: 139800, receipt: r.orderId });
    expect(r).toMatchObject({ razorpayOrderId: "order_rzp1", amountPaise: 139800, currency: "INR", keyId: "key_id", prefill: { contact: "9876543210" } });
    expect(store.stock.get("v1")).toBe(4); expect(store.orders.get(r.orderId)!.razorpayOrderId).toBe("order_rzp1");
  });
  it("releases the stock if Razorpay fails", async () => {
    createOrder.mockRejectedValue(new Error("down"));
    await expect(startCheckout(deps(), user, address)).rejects.toThrow("down");
    expect(store.stock.get("v1")).toBe(5); expect([...store.orders.values()][0].status).toBe("CANCELLED");
  });
  it("refuses an empty bag or a bag with problems", async () => {
    lines = []; expect(await status(await startCheckout(deps(), user, address).catch((e) => e))).toBe(409);
    lines = [line({ stock: 0 })]; expect(await status(await startCheckout(deps(), user, address).catch((e) => e))).toBe(409);
    expect(store.orders.size).toBe(0);
  });
  it("replaces the shopper's previous pending checkout and frees its stock", async () => {
    const a = await startCheckout(deps(), user, address);
    const b = await startCheckout(deps(), user, address);
    expect(store.orders.get(a.orderId)!.status).toBe("CANCELLED"); expect(store.orders.get(b.orderId)!.status).toBe("PENDING_PAYMENT"); expect(store.stock.get("v1")).toBe(4);
  });
  it("reports stock lost between viewing the bag and paying", async () => {
    store.stock.set("v1", 0); lines = [line({ stock: 5 })]; // bag view was stale
    expect(await status(await startCheckout(deps(), user, address).catch((e) => e))).toBe(409);
  });
  it("cancel frees stock only for the owner", async () => {
    const r = await startCheckout(deps(), user, address);
    expect(await cancelCheckout(deps(), "intruder", r.orderId)).toBe(false); expect(store.stock.get("v1")).toBe(4);
    expect(await cancelCheckout(deps(), "u1", r.orderId)).toBe(true); expect(store.stock.get("v1")).toBe(5);
  });
  it("lazy cleanup frees abandoned holds", async () => {
    await startCheckout(deps(), { ...user, id: "u2" }, address); // holds 1 unit
    const later = { ...deps(), now: () => new Date(NOW.getTime() + 20 * 60_000) };
    expect(await releaseAllExpired(later)).toBe(1); expect(store.stock.get("v1")).toBe(5);
  });
});

describe("confirmPayment (browser callback)", () => {
  const cb = (o: string, p: string, key = KEY) => ({ razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: hmacHex(key, `${o}|${p}`) });
  it("rejects a bad signature without touching the order", async () => {
    const r = await startCheckout(deps(), user, address);
    expect(await status(await confirmPayment(deps(), "u1", cb("order_rzp1", "pay_1", "forged")).catch((e) => e))).toBe(400);
    expect(store.orders.get(r.orderId)!.status).toBe("PENDING_PAYMENT");
  });
  it("will not settle another shopper's order", async () => {
    await startCheckout(deps(), user, address);
    expect(await status(await confirmPayment(deps(), "u2", cb("order_rzp1", "pay_1")).catch((e) => e))).toBe(404);
  });
  it("marks paid, records the payment once, clears the bag lines, and is idempotent", async () => {
    const r = await startCheckout(deps(), user, address);
    expect(await confirmPayment(deps(), "u1", cb("order_rzp1", "pay_1"))).toEqual({ orderId: r.orderId, outcome: "paid" });
    expect((await confirmPayment(deps(), "u1", cb("order_rzp1", "pay_1"))).outcome).toBe("already_paid");
    expect(store.orders.get(r.orderId)!.status).toBe("PAID"); expect(store.payments).toHaveLength(1); expect(store.cart.get("u1")!.has("v1")).toBe(false);
  });
});

describe("webhook", () => {
  const body = (o: object) => JSON.stringify(o);
  const captured = (amount: number, order = "order_rzp1", pay = "pay_1") => body({ event: "payment.captured", payload: { payment: { entity: { id: pay, order_id: order, amount, currency: "INR" } } } });
  const send = (raw: string, sig = hmacHex(WH, raw)) => handleWebhook(deps(), raw, sig);
  it("rejects bad or missing signatures", async () => {
    await startCheckout(deps(), user, address);
    expect((await send(captured(139800), "bad")).status).toBe(401);
    expect((await handleWebhook(deps(), captured(139800), null)).status).toBe(401);
    expect((await handleWebhook({ ...deps(), payments: { ...deps().payments, webhookSecret: undefined } }, "{}", "x")).status).toBe(503);
  });
  it("settles a captured payment and ignores replays", async () => {
    const r = await startCheckout(deps(), user, address);
    expect((await send(captured(139800))).body).toEqual({ result: "paid" });
    expect((await send(captured(139800))).body).toEqual({ result: "already_paid" });
    expect(store.orders.get(r.orderId)!.status).toBe("PAID"); expect(store.payments).toHaveLength(1);
  });
  it("never marks an order paid for a different amount", async () => {
    const r = await startCheckout(deps(), user, address);
    expect((await send(captured(100))).body).toEqual({ result: "mismatch" });
    expect(store.orders.get(r.orderId)!.status).toBe("PENDING_PAYMENT"); expect(store.payments).toHaveLength(0);
  });
  it("ignores other events and unknown orders", async () => {
    expect((await send(body({ event: "payment.failed", payload: {} }))).body).toEqual({ ignored: true });
    expect((await send(captured(1, "order_unknown"))).body).toEqual({ result: "unknown_order" });
  });
  it("accepts a late payment when the stock can be taken back", async () => {
    const r = await startCheckout(deps(), user, address);
    await releaseOrder(store, r.orderId, "EXPIRED"); expect(store.stock.get("v1")).toBe(5);
    expect((await send(captured(139800))).body).toEqual({ result: "paid_late" });
    expect(store.orders.get(r.orderId)!.status).toBe("PAID"); expect(store.stock.get("v1")).toBe(4);
  });
  it("refunds a late payment when the stock is gone", async () => {
    const r = await startCheckout(deps(), user, address);
    await releaseOrder(store, r.orderId, "EXPIRED"); store.stock.set("v1", 0); // someone else bought it
    expect((await send(captured(139800))).body).toEqual({ result: "refund_required" });
    expect(refund).toHaveBeenCalledWith("pay_1");
    expect(store.orders.get(r.orderId)!.status).toBe("REFUNDED"); expect(store.payments).toHaveLength(1); expect(store.stock.get("v1")).toBe(0);
  });
  it("keeps REFUND_REQUIRED for manual action when the refund call fails", async () => {
    const r = await startCheckout(deps(), user, address);
    await releaseOrder(store, r.orderId, "EXPIRED"); store.stock.set("v1", 0); refund.mockRejectedValue(new Error("down"));
    await send(captured(139800));
    expect(store.orders.get(r.orderId)!.status).toBe("REFUND_REQUIRED");
  });
});

describe("settlePayment direct", () => {
  it("rejects wrong currency", async () => {
    await startCheckout(deps(), user, address);
    expect((await settlePayment(store, { razorpayOrderId: "order_rzp1", paymentId: "p", amountPaise: 139800, currency: "USD", now: NOW })).result).toBe("mismatch");
  });
});

describe("status copy", () => {
  it("never promises shipping or tracking", () => {
    for (const s of ["PAID", "PENDING_PAYMENT", "EXPIRED", "CANCELLED", "REFUND_REQUIRED", "REFUNDED", "???"]) expect(JSON.stringify(statusCopy(s))).not.toMatch(/tracking|ship(ped|s)? (today|soon|by)|deliver(y|ed|s)? (by|on|in|within)|expected/i);
    expect(statusCopy("PENDING_PAYMENT").body).toContain("do not need to pay again");
  });
});
