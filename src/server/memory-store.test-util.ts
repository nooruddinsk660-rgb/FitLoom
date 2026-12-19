import type { OrderStatus } from "@/domain/checkout/status";
import type { CouponRecord } from "@/domain/coupons/model";
import type { CouponState, NewOrder, OrderRecord, Store } from "./orders-core";

/** In-memory Store with the same guarantees as Postgres: atomic stock checks, compare-and-set status, rollback on error. */
export class MemoryStore implements Store {
  stock = new Map<string, number>();
  orders = new Map<string, OrderRecord & { paidAt?: Date }>();
  payments: { orderId: string; razorpayPaymentId: string; amountPaise: number }[] = [];
  cart = new Map<string, Set<string>>();
  coupons = new Map<string, CouponRecord>();
  redemptions: { couponId: string; orderId: string; userId: string; discountPaise: number; released: boolean }[] = [];
  private seq = 0;

  async transaction<T>(fn: (s: Store) => Promise<T>): Promise<T> {
    const snap = { stock: new Map(this.stock), orders: new Map([...this.orders].map(([k, v]) => [k, { ...v }])), payments: [...this.payments], cart: new Map([...this.cart].map(([k, v]) => [k, new Set(v)])), redemptions: this.redemptions.map((r) => ({ ...r })) };
    try { return await fn(this); } catch (e) { Object.assign(this, snap); throw e; }
  }
  async decrementStock(id: string, qty: number) { const s = this.stock.get(id) ?? 0; if (s < qty) return false; this.stock.set(id, s - qty); return true; }
  async incrementStock(id: string, qty: number) { this.stock.set(id, (this.stock.get(id) ?? 0) + qty); }
  async createOrder(o: NewOrder) {
    const rec = { id: `o${++this.seq}`, userId: o.userId, status: "PENDING_PAYMENT" as OrderStatus, subtotalPaise: o.subtotalPaise, taxPaise: o.taxPaise,
      shippingPaise: o.shippingPaise, totalPaise: o.totalPaise, discountPaise: o.discountPaise ?? 0, couponCode: o.coupon?.code ?? null, razorpayOrderId: null, expiresAt: o.expiresAt, items: o.items };
    this.orders.set(rec.id, rec); return { ...rec };
  }
  async getOrder(id: string) { const o = this.orders.get(id); return o ? { ...o } : null; }
  async getOrderByRazorpayId(id: string) { const o = [...this.orders.values()].find((x) => x.razorpayOrderId === id); return o ? { ...o } : null; }
  async setRazorpayOrderId(id: string, r: string) { this.orders.get(id)!.razorpayOrderId = r; }
  async transition(id: string, from: OrderStatus[], to: OrderStatus, patch?: { paidAt?: Date }) {
    const o = this.orders.get(id); if (!o || !from.includes(o.status)) return false;
    o.status = to; if (patch?.paidAt) o.paidAt = patch.paidAt; return true;
  }
  async recordPayment(p: { orderId: string; razorpayPaymentId: string; amountPaise: number }) {
    if (!this.payments.some((x) => x.razorpayPaymentId === p.razorpayPaymentId)) this.payments.push(p);
  }
  async clearCartLines(userId: string, ids: string[]) { ids.forEach((i) => this.cart.get(userId)?.delete(i)); }
  async listExpired(now: Date, limit: number) { return [...this.orders.values()].filter((o) => o.status === "PENDING_PAYMENT" && o.expiresAt && o.expiresAt < now).slice(0, limit).map((o) => ({ ...o })); }
  async listPendingForUser(userId: string) { return [...this.orders.values()].filter((o) => o.userId === userId && o.status === "PENDING_PAYMENT").map((o) => ({ ...o })); }
  async lockCoupon(couponId: string, userId: string): Promise<CouponState | null> {
    const c = this.coupons.get(couponId); if (!c) return null;
    const live = this.redemptions.filter((r) => r.couponId === couponId && !r.released);
    return { coupon: { ...c }, totalRedemptions: live.length, userRedemptions: live.filter((r) => r.userId === userId).length };
  }
  async recordRedemption(r: { couponId: string; orderId: string; userId: string; discountPaise: number }) { this.redemptions.push({ ...r, released: false }); }
  async releaseRedemption(orderId: string) { this.redemptions.filter((r) => r.orderId === orderId).forEach((r) => { r.released = true; }); }
  async reinstateRedemption(orderId: string) { this.redemptions.filter((r) => r.orderId === orderId).forEach((r) => { r.released = false; }); }
}
