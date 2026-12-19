import { beforeEach, describe, expect, it } from "vitest";
import type { ReviewStatus } from "@/domain/reviews/model";
import { moderateReview, reportReview, submitReview, withdrawReview, type PurchasedItem, type ReviewDeps, type ReviewRecord, type ReviewStore, type UpsertReview } from "./reviews-core";
import { buildExport } from "@/domain/memory-controls/export";

class FakeStore implements ReviewStore {
  items = new Map<string, PurchasedItem & { userId: string; orderId: string }>();
  reviews = new Map<string, UpsertReview & { id: string; flagsNow: string[] }>();
  reports: { reviewId: string; userId: string }[] = [];
  async getPurchasedItem(userId: string, orderId: string, itemId: string) { const i = this.items.get(itemId); return i && i.userId === userId && i.orderId === orderId ? { productId: i.productId, size: i.size, eligible: i.eligible } : null; }
  async upsertReview(r: UpsertReview) { const id = this.reviews.get(r.orderItemId)?.id ?? `r${this.reviews.size + 1}`; this.reviews.set(r.orderItemId, { ...r, id, flagsNow: r.flags }); return { id }; }
  async deleteReview(userId: string, itemId: string) { const r = this.reviews.get(itemId); if (!r || r.userId !== userId) return false; this.reviews.delete(itemId); return true; }
  private byId(id: string) { return [...this.reviews.values()].find((r) => r.id === id); }
  async getReview(id: string): Promise<ReviewRecord | null> { const r = this.byId(id); return r ? { id, userId: r.userId, productId: r.productId, status: r.status } : null; }
  async addReport(reviewId: string, userId: string) { if (this.reports.some((x) => x.reviewId === reviewId && x.userId === userId)) return false; this.reports.push({ reviewId, userId }); return true; }
  async countReports(id: string) { return this.reports.filter((r) => r.reviewId === id).length; }
  async setStatus(id: string, status: ReviewStatus, flags?: string[]) { const r = this.byId(id); if (!r) return false; r.status = status; if (flags) r.flagsNow = flags; return true; }
}
let store: FakeStore, d: ReviewDeps;
const good = { rating: 5, title: "Lovely shirt", body: "Fits well, sleeves are slightly long.", displayName: "Asha R." };
const code = async (p: Promise<unknown>) => (await p.catch((e) => e) as Response).status;

beforeEach(() => {
  store = new FakeStore(); d = { store, moderation: "auto" };
  store.items.set("i1", { userId: "u1", orderId: "o1", productId: "p1", size: "M", eligible: true });
  store.items.set("i2", { userId: "u1", orderId: "o2", productId: "p2", size: "L", eligible: false });
});

describe("submitReview", () => {
  it("publishes a clean review from a paid order, recording the size bought", async () => {
    expect(await submitReview(d, "u1", "o1", "i1", good)).toEqual({ status: "APPROVED", live: true });
    expect(store.reviews.get("i1")).toMatchObject({ productId: "p1", size: "M", rating: 5, status: "APPROVED" });
  });
  it("is verified by construction: not delivered, not yours, or not in that order all fail", async () => {
    expect(await code(submitReview(d, "u1", "o2", "i2", good))).toBe(409);
    expect(await code(submitReview(d, "intruder", "o1", "i1", good))).toBe(404);
    expect(await code(submitReview(d, "u1", "wrong-order", "i1", good))).toBe(404);
    expect(await code(submitReview(d, "u1", "o1", "nope", good))).toBe(404);
    expect(store.reviews.size).toBe(0);
  });
  it("rejects invalid input before any lookup", async () => {
    await expect(submitReview(d, "u1", "o1", "i1", { ...good, rating: 0 })).rejects.toThrow(); expect(store.reviews.size).toBe(0);
  });
  it("holds reviews with links or contact details for a human, and records why", async () => {
    expect((await submitReview(d, "u1", "o1", "i1", { ...good, body: "Better prices at www.deals.shop or call 98765 43210" })).status).toBe("PENDING");
    expect(store.reviews.get("i1")!.flags).toEqual(["contains a link", "contains contact details"]);
  });
  it("manual mode holds everything", async () => { d.moderation = "manual"; expect((await submitReview(d, "u1", "o1", "i1", good)).live).toBe(false); });
  it("re-screens an edit: a clean review edited to add a link goes back to the queue", async () => {
    await submitReview(d, "u1", "o1", "i1", good);
    expect((await submitReview(d, "u1", "o1", "i1", { ...good, body: "see https://x.in" })).status).toBe("PENDING"); expect(store.reviews.size).toBe(1);
  });
});

describe("withdrawReview", () => {
  it("removes your own review only", async () => {
    await submitReview(d, "u1", "o1", "i1", good);
    expect(await code(withdrawReview(d, "intruder", "i1"))).toBe(404); expect(store.reviews.size).toBe(1);
    await withdrawReview(d, "u1", "i1"); expect(store.reviews.size).toBe(0);
    expect(await code(withdrawReview(d, "u1", "i1"))).toBe(404);
  });
});

describe("reportReview", () => {
  beforeEach(async () => { await submitReview(d, "u1", "o1", "i1", good); });
  it("accepts one report per shopper and never your own review", async () => {
    expect(await reportReview(d, "u2", "r1", { reason: "spam" })).toMatchObject({ alreadyReported: false, hidden: false });
    expect(await reportReview(d, "u2", "r1", { reason: "spam" })).toMatchObject({ alreadyReported: true });
    expect(await code(reportReview(d, "u1", "r1", { reason: "spam" }))).toBe(400);
    expect(store.reports).toHaveLength(1);
  });
  it("pulls a review back for a human after enough different reports", async () => {
    await reportReview(d, "u2", "r1", { reason: "spam" }); await reportReview(d, "u3", "r1", { reason: "offensive" });
    expect(store.reviews.get("i1")!.status).toBe("APPROVED");
    expect(await reportReview(d, "u4", "r1", { reason: "other" })).toMatchObject({ hidden: true });
    expect(store.reviews.get("i1")).toMatchObject({ status: "PENDING", flagsNow: ["reported by shoppers"] });
  });
  it("cannot report what is not visible or does not exist, or use a bogus reason", async () => {
    expect(await code(reportReview(d, "u2", "ghost", { reason: "spam" }))).toBe(404);
    await expect(reportReview(d, "u2", "r1", { reason: "because" })).rejects.toThrow();
    store.reviews.get("i1")!.status = "PENDING"; expect(await code(reportReview(d, "u2", "r1", { reason: "spam" }))).toBe(404);
  });
});

describe("moderateReview", () => {
  it("approves or rejects and clears flags; rejects other statuses and unknown reviews", async () => {
    d.moderation = "manual"; await submitReview(d, "u1", "o1", "i1", good);
    expect(await moderateReview(d, "r1", { status: "APPROVED" })).toEqual({ status: "APPROVED" }); expect(store.reviews.get("i1")!.flagsNow).toEqual([]);
    await expect(moderateReview(d, "r1", { status: "PENDING" })).rejects.toThrow(); expect(await code(moderateReview(d, "nope", { status: "REJECTED" }))).toBe(404);
  });
});

describe("export includes reviews", () => {
  it("lists a shopper's own reviews and nothing internal", () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const e = buildExport({ user: { id: "u1", email: "a@b.in", name: null, createdAt: now, personalisationConsent: true }, fitProfile: null, fitFeedback: [], wishlist: [], orders: [], activity: [], memory: null, memoryError: null, now,
      reviews: [{ product: "Oxford", rating: 5, title: null, body: "Nice", size: "M", status: "APPROVED", displayName: "Asha R.", writtenAt: now }] });
    expect(e.reviews[0]).toMatchObject({ product: "Oxford", writtenAt: "2026-12-12T00:00:00.000Z" });
  });
});
