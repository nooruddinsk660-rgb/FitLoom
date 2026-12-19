/**
 * Real-Postgres integration tests for coupons, admin coupon rules and settings.
 * Skipped by default. Run with `npm run test:db` against a THROWAWAY local database (see checkout.integration.test.ts).
 * Modules that touch Prisma are imported lazily so the default test run never loads the client.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hmacHex } from "@/domain/checkout/signatures";
import type { AddressInput } from "@/domain/checkout/address";
import { computeTotals } from "@/domain/checkout/totals";
import type { CheckoutDeps } from "./checkout";

let db: typeof import("@/lib/db")["db"];
let addToCart: typeof import("./cart")["addToCart"], getCart: typeof import("./cart")["getCart"];
let startCheckout: typeof import("./checkout")["startCheckout"], handleWebhook: typeof import("./checkout")["handleWebhook"];
let PrismaStore: typeof import("./orders-store")["PrismaStore"];
let applyCouponCode: typeof import("./coupons")["applyCouponCode"];
let admin: typeof import("./admin-coupons");
let settings: typeof import("./settings");

const RUN = process.env.RUN_DB_TESTS === "1";
const WH_SECRET = "test_webhook_secret";
const ADDRESS = { fullName: "Test Buyer", phone: "9123702916", line1: "1 Test Road", line2: null, city: "Kolkata", state: "West Bengal", pincode: "700001" } as AddressInput;
const CLOCK = new Date("2027-03-01T10:00:00Z");
const gatewayAmounts: number[] = [];
let seq = 0;
const uniq = () => `${Date.now().toString(36)}${seq++}`.toUpperCase();

const deps = (): CheckoutDeps => ({
  store: new PrismaStore(), getCart, shipping: { flatPaise: 0, freeAbovePaise: null }, now: () => CLOCK, ttlMs: 15 * 60_000,
  payments: { keyId: "rzp_test", keySecret: "test_key_secret", webhookSecret: WH_SECRET,
    createOrder: async ({ receipt, amountPaise }) => { gatewayAmounts.push(amountPaise); return `order_${receipt}`; }, refund: async () => {} },
});
const makeUser = async (tag: string) => db.user.create({ data: { email: `${tag}-${uniq().toLowerCase()}@it.test`, name: tag } });
const variantWithStock = async (stock: number, skip: number) => {
  const v = await db.variant.findFirstOrThrow({ where: { status: "ACTIVE" }, orderBy: { sku: "asc" }, skip });
  await db.variant.update({ where: { id: v.id }, data: { stock } });
  return v;
};
const stockOf = async (id: string) => (await db.variant.findUniqueOrThrow({ where: { id } })).stock;
const makeCoupon = (over: Record<string, unknown> = {}) => db.coupon.create({ data: { code: `IT${uniq()}`, kind: "PERCENT", value: 10, perUserLimit: 1, ...over } });
const bagWith = async (userId: string, variantId: string, qty = 1) => { await addToCart(userId, variantId, qty); return getCart(userId); };
const webhookBody = (orderId: string, paymentId: string, amount: number) =>
  JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: "INR" } } } });
const message = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof Response ? ((await e.json()) as { error: string }).error : `other:${(e as Error).message}`; } };

describe.runIf(RUN)("coupons against real Postgres", () => {
  beforeAll(async () => {
    ({ db } = await import("@/lib/db"));
    ({ addToCart, getCart } = await import("./cart"));
    ({ startCheckout, handleWebhook } = await import("./checkout"));
    ({ PrismaStore } = await import("./orders-store"));
    ({ applyCouponCode } = await import("./coupons"));
    admin = await import("./admin-coupons");
    settings = await import("./settings");
  });
  afterAll(async () => { await db.$disconnect(); });

  it("a one-use code goes to exactly one of six simultaneous shoppers, and the others keep their stock", async () => {
    const v = await variantWithStock(20, 10);
    const coupon = await makeCoupon({ usageLimit: 1 });
    const users = await Promise.all(Array.from({ length: 6 }, (_, i) => makeUser(`cr${i}`)));
    const shown = new Map<string, number>(); // what each shopper's screen says they will pay, discount included
    for (const u of users) { const cart = await bagWith(u.id, v.id); await applyCouponCode(u.id, coupon.code, cart.subtotalPaise); shown.set(u.id, computeTotals(await getCart(u.id), deps().shipping).totalPaise); }
    const results = await Promise.allSettled(users.map((u) => startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS, shown.get(u.id))));
    // The invariant that matters: one discounted order, one live redemption, whatever the timing.
    expect(await db.order.count({ where: { userId: { in: users.map((u) => u.id) }, couponCode: coupon.code } })).toBe(1);
    expect(await db.couponRedemption.count({ where: { couponId: coupon.id, releasedAt: null } })).toBe(1);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1); // nobody is silently charged full price instead
    for (const r of results) if (r.status === "rejected") {
      expect((r.reason as Response).status).toBe(409);
      expect(((await (r.reason as Response).json()) as { error: string }).error).toMatch(/fully claimed|total changed/);
    }
    expect(await stockOf(v.id)).toBe(19); // only the winner holds a unit
    expect(await db.order.count({ where: { userId: { in: users.map((u) => u.id) }, status: "PENDING_PAYMENT" } })).toBe(1);
  });

  it("charges the discounted amount end to end, and a payment for the undiscounted amount is refused", async () => {
    const v = await variantWithStock(5, 11);
    const coupon = await makeCoupon({ kind: "FLAT", value: 20_000, perUserLimit: 1 });
    const u = await makeUser("amount");
    const cart = await bagWith(u.id, v.id);
    await applyCouponCode(u.id, coupon.code, cart.subtotalPaise);
    const priced = await getCart(u.id);
    expect(priced.coupon).toMatchObject({ code: coupon.code, discountPaise: 20_000 });
    const co = await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    const order = await db.order.findUniqueOrThrow({ where: { id: co.orderId } });
    expect(order).toMatchObject({ subtotalPaise: cart.subtotalPaise, discountPaise: 20_000, couponCode: coupon.code, totalPaise: cart.subtotalPaise - 20_000 });
    expect(gatewayAmounts.at(-1)).toBe(order.totalPaise);
    const full = webhookBody(co.razorpayOrderId, "pay_full", cart.subtotalPaise);
    expect((await handleWebhook(deps(), full, hmacHex(WH_SECRET, full))).body).toEqual({ result: "mismatch" });
    const right = webhookBody(co.razorpayOrderId, `pay_${uniq()}`, order.totalPaise);
    expect((await handleWebhook(deps(), right, hmacHex(WH_SECRET, right))).body).toEqual({ result: "paid" });
    // the used code does not follow the shopper into their next visit, and cannot be used again
    expect((await db.cart.findUniqueOrThrow({ where: { userId: u.id } })).couponCode).toBeNull();
    const next = await bagWith(u.id, v.id);
    expect(await message(applyCouponCode(u.id, coupon.code, next.subtotalPaise))).toContain("already used");
  });

  it("the shopper's own unpaid checkout does not make their code look used, and restarting replaces the hold", async () => {
    const v = await variantWithStock(5, 12);
    const coupon = await makeCoupon();
    const u = await makeUser("restart");
    const cart = await bagWith(u.id, v.id);
    await applyCouponCode(u.id, coupon.code, cart.subtotalPaise);
    const first = await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    expect((await getCart(u.id)).coupon?.code).toBe(coupon.code); // still shown in the bag while the first checkout is open
    await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    expect((await db.order.findUniqueOrThrow({ where: { id: first.orderId } })).status).toBe("CANCELLED");
    expect(await db.couponRedemption.count({ where: { couponId: coupon.id, releasedAt: null } })).toBe(1);
    expect(await stockOf(v.id)).toBe(4);
  });

  it("explains in the bag when a saved code has expired, and applies no discount", async () => {
    const v = await variantWithStock(5, 13);
    const coupon = await makeCoupon();
    const u = await makeUser("expired");
    const cart = await bagWith(u.id, v.id);
    await applyCouponCode(u.id, coupon.code, cart.subtotalPaise);
    await db.coupon.update({ where: { id: coupon.id }, data: { endsAt: new Date("2020-01-01T00:00:00Z") } });
    const after = await getCart(u.id);
    expect(after.coupon).toBeNull();
    expect(after.couponNote).toContain("expired");
    expect(await message(startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS))).toBe("ok"); // checks out at full price, never at a stale discount
    expect(gatewayAmounts.at(-1)).toBe(cart.subtotalPaise);
  });

  it("rejects wrong codes with one wording and enforces the minimum bag value", async () => {
    const v = await variantWithStock(5, 14);
    const u = await makeUser("reject");
    const cart = await bagWith(u.id, v.id);
    expect(await message(applyCouponCode(u.id, "NOPE12345", cart.subtotalPaise))).toBe("That code isn't valid.");
    const paused = await makeCoupon({ active: false });
    expect(await message(applyCouponCode(u.id, paused.code, cart.subtotalPaise))).toBe("That code isn't valid.");
    const big = await makeCoupon({ minSubtotalPaise: cart.subtotalPaise + 100_000 });
    expect(await message(applyCouponCode(u.id, big.code, cart.subtotalPaise))).toContain("Add ₹1,000 more");
    expect(await message(applyCouponCode(u.id, "   ", cart.subtotalPaise))).toBe("Enter a code.");
  });

  it("admin rules: duplicates refused, used coupons keep their terms and cannot be deleted, unused ones can", async () => {
    const code = `AD${uniq()}`;
    const made = await admin.createCoupon({ code: code.toLowerCase(), kind: "PERCENT", value: 15, maxDiscountPaise: 50_000 });
    expect(made.code).toBe(code);
    expect(await message(admin.createCoupon({ code, kind: "FLAT", value: 100 }))).toContain("already exists");
    const unused = await admin.createCoupon({ code: `AD${uniq()}`, kind: "FLAT", value: 5_000 });
    await admin.updateCoupon(unused.id, { code: unused.code, kind: "FLAT", value: 7_500 }); // free to change until used
    expect((await db.coupon.findUniqueOrThrow({ where: { id: unused.id } })).value).toBe(7_500);

    const v = await variantWithStock(5, 15);
    const u = await makeUser("admin-rules");
    const cart = await bagWith(u.id, v.id);
    await applyCouponCode(u.id, code, cart.subtotalPaise);
    await startCheckout(deps(), { id: u.id, email: u.email }, ADDRESS);
    expect(await message(admin.updateCoupon(made.id, { code, kind: "PERCENT", value: 99 }))).toContain("has been used");
    await admin.updateCoupon(made.id, { code, kind: "PERCENT", value: 15, maxDiscountPaise: 50_000, usageLimit: 100, active: false }); // limits and pause stay editable
    expect(await message(admin.deleteCoupon(made.id))).toContain("Pause it instead");
    await admin.deleteCoupon(unused.id);
    expect(await db.coupon.findUnique({ where: { id: unused.id } })).toBeNull();
    const row = (await admin.listAdminCoupons(CLOCK)).find((c) => c.id === made.id)!;
    expect(row).toMatchObject({ locked: true, used: 1, status: "paused", usageLimit: 100 });
  });

  it("settings: only changed keys are saved, the rest keep following the environment and defaults", async () => {
    await db.setting.deleteMany(); (globalThis as { __fitloomSettings?: unknown }).__fitloomSettings = undefined;
    const base = await settings.getSettings();
    expect(Object.values(base.sources).every((s) => s !== "saved")).toBe(true);
    const changed = await settings.saveSettings({ ...base.values, shippingFlatPaise: base.values.shippingFlatPaise + 4_900, lowStockThreshold: 7 });
    expect(changed.sort()).toEqual(["lowStockThreshold", "shippingFlatPaise"]);
    const after = await settings.getSettings();
    expect(after.values).toMatchObject({ shippingFlatPaise: base.values.shippingFlatPaise + 4_900, lowStockThreshold: 7 });
    expect(after.sources).toMatchObject({ shippingFlatPaise: "saved", lowStockThreshold: "saved", reviewModeration: base.sources.reviewModeration });
    expect((await settings.getShippingConfig()).flatPaise).toBe(base.values.shippingFlatPaise + 4_900);
    expect(await settings.getLowStockThreshold()).toBe(7);
    await db.setting.update({ where: { key: "lowStockThreshold" }, data: { value: "garbage" } }); (globalThis as { __fitloomSettings?: unknown }).__fitloomSettings = undefined;
    expect((await settings.getSettings()).values.lowStockThreshold).toBe(3); // a corrupt saved value is ignored, never trusted
    await db.setting.deleteMany(); (globalThis as { __fitloomSettings?: unknown }).__fitloomSettings = undefined;
  });
});
