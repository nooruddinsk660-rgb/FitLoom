/**
 * Real-Postgres integration tests for the money path (stock, settlement, refunds).
 * Skipped by default, so `npm test` needs no database. Run against a THROWAWAY local database:
 *   npm run db:push && npm run db:seed && npm run test:db
 * Uses the real PrismaStore and cart service; only the payment gateway is faked.
 * Modules that touch Prisma are imported lazily so the default test run never loads the client.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hmacHex } from "@/domain/checkout/signatures";
import type { AddressInput } from "@/domain/checkout/address";
import type { CheckoutDeps } from "./checkout";

let db: typeof import("@/lib/db")["db"];
let addToCart: typeof import("./cart")["addToCart"], getCart: typeof import("./cart")["getCart"];
let confirmPayment: typeof import("./checkout")["confirmPayment"], handleWebhook: typeof import("./checkout")["handleWebhook"];
let releaseAllExpired: typeof import("./checkout")["releaseAllExpired"], startCheckout: typeof import("./checkout")["startCheckout"];
let PrismaStore: typeof import("./orders-store")["PrismaStore"];

const RUN = process.env.RUN_DB_TESTS === "1";
const KEY_SECRET = "test_key_secret", WH_SECRET = "test_webhook_secret";
const ADDRESS = { fullName: "Test Buyer", phone: "9123702916", line1: "1 Test Road", line2: null, city: "Kolkata", state: "West Bengal", pincode: "700001" } as AddressInput;

let clock = new Date("2026-12-15T10:00:00Z");
const refunds: string[] = [];
let seq = 0;
// Razorpay payment ids are globally unique, so every test mints its own: reruns on the same database stay valid.
const pid = (tag: string) => `pay_${tag}_${Date.now().toString(36)}${seq++}`;
const deps = (): CheckoutDeps => ({
  store: new PrismaStore(), getCart, shipping: { flatPaise: 0, freeAbovePaise: null }, now: () => clock, ttlMs: 15 * 60_000,
  payments: { keyId: "rzp_test", keySecret: KEY_SECRET, webhookSecret: WH_SECRET,
    createOrder: async ({ receipt }) => `order_${receipt}`, refund: async (id) => { refunds.push(id); } },
});
const makeUser = async (tag: string) => db.user.create({ data: { email: `${tag}-${Date.now()}-${seq++}@it.test`, name: tag } });
const variantWithStock = async (stock: number, skip = 0) => {
  const v = await db.variant.findFirstOrThrow({ where: { status: "ACTIVE" }, orderBy: { sku: "asc" }, skip });
  await db.variant.update({ where: { id: v.id }, data: { stock } });
  return v;
};
const stockOf = async (id: string) => (await db.variant.findUniqueOrThrow({ where: { id } })).stock;
const pay = (razorpayOrderId: string, paymentId: string) => ({ razorpay_order_id: razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: hmacHex(KEY_SECRET, `${razorpayOrderId}|${paymentId}`) });
const webhookBody = (orderId: string, paymentId: string, amount: number, currency = "INR") =>
  JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency } } } });

describe.runIf(RUN)("checkout against real Postgres", () => {
  beforeAll(async () => {
    ({ db } = await import("@/lib/db"));
    ({ addToCart, getCart } = await import("./cart"));
    ({ confirmPayment, handleWebhook, releaseAllExpired, startCheckout } = await import("./checkout"));
    ({ PrismaStore } = await import("./orders-store"));
    clock = new Date("2026-12-15T10:00:00Z"); refunds.length = 0;
  });
  afterAll(async () => { await db.$disconnect(); });

  it("never oversells: 8 simultaneous buyers, 3 units, exactly 3 succeed", async () => {
    const v = await variantWithStock(3);
    const users = await Promise.all(Array.from({ length: 8 }, (_, i) => makeUser(`race${i}`)));
    for (const u of users) await addToCart(u.id, v.id, 1);
    const results = await Promise.allSettled(users.map((u) => startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    expect(ok).toBe(3);
    expect(await stockOf(v.id)).toBe(0);
    const pending = await db.order.count({ where: { userId: { in: users.map((u) => u.id) }, status: "PENDING_PAYMENT" } });
    expect(pending).toBe(3);
    for (const r of results) if (r.status === "rejected") expect((r.reason as Response).status).toBe(409);
  });

  it("browser callback and webhook racing for the same payment settle exactly once", async () => {
    const v = await variantWithStock(5, 1);
    const u = await makeUser("idem");
    await addToCart(u.id, v.id, 2);
    const co = await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    const P = pid("idem");
    expect(await stockOf(v.id)).toBe(3);
    const order = await db.order.findUniqueOrThrow({ where: { id: co.orderId } });
    const [a, b] = await Promise.all([
      confirmPayment(deps(), u.id, pay(co.razorpayOrderId, P)),
      handleWebhook(deps(), webhookBody(co.razorpayOrderId, P, order.totalPaise), hmacHex(WH_SECRET, webhookBody(co.razorpayOrderId, P, order.totalPaise))),
    ]);
    const outcomes = [a.outcome, (b.body as any).result].sort();
    expect(outcomes).toEqual(["already_paid", "paid"]);
    const after = await db.order.findUniqueOrThrow({ where: { id: co.orderId }, include: { payments: true } });
    expect(after.status).toBe("PAID");
    expect(after.payments.length).toBe(1);
    expect(await stockOf(v.id)).toBe(3); // not decremented twice
    // replaying the webhook later is harmless
    const raw = webhookBody(co.razorpayOrderId, P, order.totalPaise);
    expect((await handleWebhook(deps(), raw, hmacHex(WH_SECRET, raw))).body).toEqual({ result: "already_paid" });
    expect(refunds).not.toContain(P);
  });

  it("rejects a forged callback signature, a bad webhook signature, and an amount mismatch", async () => {
    const v = await variantWithStock(4, 2);
    const u = await makeUser("forge");
    await addToCart(u.id, v.id, 1);
    const co = await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    const P = pid("forge");
    const order = await db.order.findUniqueOrThrow({ where: { id: co.orderId } });
    await expect(confirmPayment(deps(), u.id, { ...pay(co.razorpayOrderId, P), razorpay_signature: "0".repeat(64) })).rejects.toMatchObject({ status: 400 });
    const raw = webhookBody(co.razorpayOrderId, P, order.totalPaise);
    expect((await handleWebhook(deps(), raw, "bad")).status).toBe(401);
    const short = webhookBody(co.razorpayOrderId, P, order.totalPaise - 1);
    expect((await handleWebhook(deps(), short, hmacHex(WH_SECRET, short))).body).toEqual({ result: "mismatch" });
    const wrongCur = webhookBody(co.razorpayOrderId, P, order.totalPaise, "USD");
    expect((await handleWebhook(deps(), wrongCur, hmacHex(WH_SECRET, wrongCur))).body).toEqual({ result: "mismatch" });
    expect((await db.order.findUniqueOrThrow({ where: { id: co.orderId } })).status).toBe("PENDING_PAYMENT");
    // another shopper cannot confirm someone else's payment
    const other = await makeUser("thief");
    await expect(confirmPayment(deps(), other.id, pay(co.razorpayOrderId, P))).rejects.toMatchObject({ status: 404 });
  });

  it("expired holds return stock; a late payment re-takes stock when it is still free", async () => {
    const v = await variantWithStock(2, 3);
    const u = await makeUser("late-ok");
    await addToCart(u.id, v.id, 1);
    const co = await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    expect(await stockOf(v.id)).toBe(1);
    clock = new Date(clock.getTime() + 16 * 60_000);
    await releaseAllExpired(deps());
    expect(await stockOf(v.id)).toBe(2);
    expect((await db.order.findUniqueOrThrow({ where: { id: co.orderId } })).status).toBe("EXPIRED");
    const order = await db.order.findUniqueOrThrow({ where: { id: co.orderId } });
    const P = pid("late");
    const raw = webhookBody(co.razorpayOrderId, P, order.totalPaise);
    expect((await handleWebhook(deps(), raw, hmacHex(WH_SECRET, raw))).body).toEqual({ result: "paid_late" });
    expect(await stockOf(v.id)).toBe(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: co.orderId } })).status).toBe("PAID");
  });

  it("a late payment is refunded automatically when the stock was sold to someone else", async () => {
    const v = await variantWithStock(1, 4);
    const a = await makeUser("late-a"), b = await makeUser("late-b");
    await addToCart(a.id, v.id, 1); await addToCart(b.id, v.id, 1);
    const coA = await startCheckout(deps(), { id: a.id, email: a.email }, ADDRESS);
    expect(await stockOf(v.id)).toBe(0);
    clock = new Date(clock.getTime() + 16 * 60_000);
    await startCheckout(deps(), { id: b.id, email: b.email }, ADDRESS); // lazily releases A's hold, then takes the unit
    expect(await stockOf(v.id)).toBe(0);
    const orderA = await db.order.findUniqueOrThrow({ where: { id: coA.orderId } });
    const P = pid("refund");
    const raw = webhookBody(coA.razorpayOrderId, P, orderA.totalPaise);
    const res = await handleWebhook(deps(), raw, hmacHex(WH_SECRET, raw));
    expect(res.body).toEqual({ result: "refund_required" });
    expect(refunds).toContain(P);
    expect((await db.order.findUniqueOrThrow({ where: { id: coA.orderId } })).status).toBe("REFUNDED");
    expect(await stockOf(v.id)).toBe(0); // B keeps the unit
  });

  it("a shopper restarting checkout replaces their previous hold instead of double-reserving", async () => {
    const v = await variantWithStock(5, 5);
    const u = await makeUser("restart");
    await addToCart(u.id, v.id, 2);
    await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    expect(await stockOf(v.id)).toBe(3);
    expect(await db.order.count({ where: { userId: u.id, status: "PENDING_PAYMENT" } })).toBe(1);
  });
});
