import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminOrderAction, OrderListQuery, ShipInput, allowedActions, canChangeRole } from "@/domain/admin/orders";
import { fulfilmentCopy, orderHeadline } from "@/domain/checkout/status";
import { handleOrderAction, type FulfilmentDeps, type FulfilmentStore, type OrderEventInput, type OrderForAdmin } from "./admin-orders";

class Fake implements FulfilmentStore {
  orders = new Map<string, OrderForAdmin>(); stock = new Map<string, number>(); events: (OrderEventInput & { orderId: string })[] = []; shipped: Record<string, unknown> = {};
  async getOrder(id: string) { const o = this.orders.get(id); return o ? structuredClone(o) : null; }
  async ship(id: string, d: { carrier: string; trackingNumber: string; trackingUrl: string | null; at: Date }) { const o = this.orders.get(id)!; if (o.status !== "PAID" || o.fulfilment !== "PROCESSING") return false; o.fulfilment = "SHIPPED"; this.shipped = d; return true; }
  async deliver(id: string) { const o = this.orders.get(id)!; if (o.status !== "PAID" || o.fulfilment !== "SHIPPED") return false; o.fulfilment = "DELIVERED"; return true; }
  async cancelAndRestock(id: string) { const o = this.orders.get(id)!; if (o.status !== "PAID" || o.fulfilment !== "PROCESSING") return false; o.status = "REFUND_REQUIRED"; o.fulfilment = "CANCELLED"; o.items.forEach((i) => this.stock.set(i.variantId, (this.stock.get(i.variantId) ?? 0) + i.qty)); return true; }
  async markRefunded(id: string) { const o = this.orders.get(id)!; if (o.status !== "REFUND_REQUIRED") return false; o.status = "REFUNDED"; return true; }
  async addEvent(orderId: string, e: OrderEventInput) { this.events.push({ ...e, orderId }); }
}
let store: Fake, refund: ReturnType<typeof vi.fn>, d: FulfilmentDeps;
const NOW = new Date("2026-12-13T10:00:00Z");
const base = (o: Partial<OrderForAdmin> = {}): OrderForAdmin => ({ id: "o1", userId: "u1", status: "PAID", fulfilment: "PROCESSING", items: [{ variantId: "v1", qty: 2, productName: "Oxford" }], paymentIds: ["pay_1"], ...o });
const ship = { action: "ship", carrier: "Delhivery", trackingNumber: "DL12345", trackingUrl: "" };
const code = async (p: Promise<unknown>) => ((await p.catch((e) => e)) as Response).status;
beforeEach(() => { store = new Fake(); store.orders.set("o1", base()); store.stock.set("v1", 3); refund = vi.fn().mockResolvedValue(undefined); d = { store, refund, now: () => NOW }; });

describe("validation and rules", () => {
  it("validates shipping details", () => {
    expect(ShipInput.parse({ carrier: "DTDC", trackingNumber: "AB-123", trackingUrl: "" }).trackingUrl).toBeNull();
    for (const bad of [{ carrier: "D", trackingNumber: "AB-123" }, { carrier: "DTDC", trackingNumber: "a b" }, { carrier: "DTDC", trackingNumber: "AB-123", trackingUrl: "http://x.in" }, { carrier: "DTDC", trackingNumber: "AB-123", trackingUrl: "javascript:alert(1)" }]) expect(() => ShipInput.parse(bad)).toThrow();
  });
  it("needs a reason to cancel and rejects unknown actions", () => { expect(() => AdminOrderAction.parse({ action: "cancel", reason: "" })).toThrow(); expect(() => AdminOrderAction.parse({ action: "delete" })).toThrow(); expect(AdminOrderAction.parse({ action: "deliver" })).toEqual({ action: "deliver" }); });
  it("decides which actions are available", () => {
    expect(allowedActions({ status: "PAID", fulfilment: "PROCESSING", hasPayment: true })).toEqual({ ship: true, deliver: false, cancel: true, retryRefund: false, markRefunded: false });
    expect(allowedActions({ status: "PAID", fulfilment: "SHIPPED", hasPayment: true })).toMatchObject({ ship: false, deliver: true, cancel: false });
    expect(allowedActions({ status: "REFUND_REQUIRED", fulfilment: "CANCELLED", hasPayment: false })).toMatchObject({ retryRefund: false, markRefunded: true });
    expect(allowedActions({ status: "PENDING_PAYMENT", fulfilment: "PROCESSING", hasPayment: false })).toEqual({ ship: false, deliver: false, cancel: false, retryRefund: false, markRefunded: false });
  });
  it("parses list queries", () => { expect(OrderListQuery.parse({})).toEqual({ status: "all", fulfilment: "all", page: 1 }); expect(() => OrderListQuery.parse({ status: "x" })).toThrow(); });
  it("protects the last admin and yourself", () => {
    const i = { actorId: "a", targetId: "b", from: "CUSTOMER", to: "ADMIN", adminCount: 1 };
    expect(canChangeRole(i)).toEqual({ ok: true }); expect(canChangeRole({ ...i, from: "ADMIN", to: "CUSTOMER", adminCount: 1 })).toMatchObject({ ok: false, status: 409 });
    expect(canChangeRole({ ...i, from: "ADMIN", to: "CUSTOMER", adminCount: 2 })).toEqual({ ok: true }); expect(canChangeRole({ ...i, targetId: "a", from: "ADMIN", to: "CUSTOMER", adminCount: 3 })).toMatchObject({ ok: false, status: 400 });
    expect(canChangeRole({ ...i, from: "ADMIN", to: "ADMIN" })).toMatchObject({ ok: false });
  });
  it("describes orders by what has happened, with no promises", () => {
    expect(orderHeadline("PAID", "SHIPPED")).toBe("Shipped"); expect(orderHeadline("PAID", "PROCESSING")).toBe("Paid, being prepared"); expect(orderHeadline("PENDING_PAYMENT", "PROCESSING")).toBe("Awaiting payment");
    for (const f of ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]) expect(fulfilmentCopy(f)).not.toMatch(/within|by (monday|tomorrow)|\d+ (days|hours)|expected/i);
  });
});

describe("ship and deliver", () => {
  it("ships a paid order with a customer-visible event", async () => {
    await handleOrderAction(d, "admin1", "o1", ship);
    expect(store.orders.get("o1")!.fulfilment).toBe("SHIPPED"); expect(store.shipped).toMatchObject({ carrier: "Delhivery", trackingNumber: "DL12345", trackingUrl: null, at: NOW });
    expect(store.events[0]).toMatchObject({ type: "SHIPPED", visible: true, actorId: "admin1" });
  });
  it("cannot ship twice, ship an unpaid order, or ship a missing one", async () => {
    await handleOrderAction(d, "a", "o1", ship); expect(await code(handleOrderAction(d, "a", "o1", ship))).toBe(409);
    store.orders.set("o2", base({ id: "o2", status: "PENDING_PAYMENT" })); expect(await code(handleOrderAction(d, "a", "o2", ship))).toBe(409);
    expect(await code(handleOrderAction(d, "a", "ghost", ship))).toBe(404); expect(store.events).toHaveLength(1);
  });
  it("delivers only a shipped order", async () => {
    expect(await code(handleOrderAction(d, "a", "o1", { action: "deliver" }))).toBe(409);
    await handleOrderAction(d, "a", "o1", ship); await handleOrderAction(d, "a", "o1", { action: "deliver" });
    expect(store.orders.get("o1")!.fulfilment).toBe("DELIVERED"); expect(store.events.at(-1)).toMatchObject({ type: "DELIVERED", visible: true });
  });
  it("reports a lost race instead of overwriting", async () => {
    const racy: FulfilmentStore = { ...store, getOrder: (id) => store.getOrder(id), ship: async () => false, deliver: async () => false, cancelAndRestock: async () => false, markRefunded: async () => false, addEvent: (o, e) => store.addEvent(o, e) };
    expect(await code(handleOrderAction({ ...d, store: racy }, "a", "o1", ship))).toBe(409); expect(store.events).toHaveLength(0);
  });
});

describe("cancel and refund", () => {
  it("cancels, restocks exactly once, refunds and records the story", async () => {
    const r = await handleOrderAction(d, "admin1", "o1", { action: "cancel", reason: "Customer asked by phone" });
    expect(r).toMatchObject({ refund: "done" }); expect(store.stock.get("v1")).toBe(5); expect(refund).toHaveBeenCalledWith("pay_1"); expect(store.orders.get("o1")).toMatchObject({ status: "REFUNDED", fulfilment: "CANCELLED" });
    expect(store.events.filter((e) => e.visible).map((e) => e.type)).toEqual(["CANCELLED", "REFUNDED"]);
    expect(store.events.find((e) => e.type === "NOTE")).toMatchObject({ visible: false, note: "Cancel reason: Customer asked by phone" });
    expect(await code(handleOrderAction(d, "admin1", "o1", { action: "cancel", reason: "again" }))).toBe(409); expect(store.stock.get("v1")).toBe(5);
  });
  it("cannot cancel a shipped order", async () => { await handleOrderAction(d, "a", "o1", ship); expect(await code(handleOrderAction(d, "a", "o1", { action: "cancel", reason: "oops" }))).toBe(409); expect(store.stock.get("v1")).toBe(3); });
  it("keeps the order as refund-needed and says so when the refund fails, then lets an admin retry", async () => {
    refund.mockRejectedValueOnce(new Error("razorpay down"));
    const r = await handleOrderAction(d, "a", "o1", { action: "cancel", reason: "stock error" });
    expect(r).toMatchObject({ refund: "failed" }); expect(store.orders.get("o1")!.status).toBe("REFUND_REQUIRED"); expect(store.events.at(-1)).toMatchObject({ type: "REFUND_FAILED", visible: false });
    expect(await handleOrderAction(d, "a", "o1", { action: "retry_refund" })).toMatchObject({ refund: "done" }); expect(store.orders.get("o1")!.status).toBe("REFUNDED");
    expect(await code(handleOrderAction(d, "a", "o1", { action: "retry_refund" }))).toBe(409);
  });
  it("handles an order with no recorded payment, and manual refund marking", async () => {
    store.orders.set("o3", base({ id: "o3", paymentIds: [] }));
    expect(await handleOrderAction(d, "a", "o3", { action: "cancel", reason: "test" })).toMatchObject({ refund: "no_payment" }); expect(refund).not.toHaveBeenCalled();
    expect(await code(handleOrderAction(d, "a", "o3", { action: "retry_refund" }))).toBe(409);
    await handleOrderAction(d, "a", "o3", { action: "mark_refunded" }); expect(store.orders.get("o3")!.status).toBe("REFUNDED"); expect(store.events.filter((e) => e.orderId === "o3" && e.visible).at(-1)?.type).toBe("REFUNDED");
    expect(await code(handleOrderAction(d, "a", "o3", { action: "mark_refunded" }))).toBe(409);
  });
});
