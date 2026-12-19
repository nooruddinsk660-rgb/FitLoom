import { describe, expect, it } from "vitest";
import { CouponInput, couponStatus, describeCoupon, discountFor, evaluateCoupon, normaliseCode, type CouponRecord } from "./model";

const NOW = new Date("2026-12-20T10:00:00Z");
const base: CouponRecord = { id: "c1", code: "WELCOME10", kind: "PERCENT", value: 10, maxDiscountPaise: null, minSubtotalPaise: 0,
  startsAt: null, endsAt: null, usageLimit: null, perUserLimit: 1, active: true };
const ctx = (over: Partial<Parameters<typeof evaluateCoupon>[1]> = {}) => ({ subtotalPaise: 200_000, now: NOW, totalRedemptions: 0, userRedemptions: 0, ...over });
const reason = (c: CouponRecord | null, over = {}) => { const v = evaluateCoupon(c, ctx(over)); return v.ok ? "ok" : v.reason; };

describe("discountFor", () => {
  it("takes a whole percent and rounds down to whole paise", () => expect(discountFor(base, 199_999)).toBe(19_999));
  it("caps a percentage at the maximum", () => expect(discountFor({ ...base, value: 50, maxDiscountPaise: 30_000 }, 200_000)).toBe(30_000));
  it("never exceeds the subtotal", () => {
    expect(discountFor({ ...base, kind: "FLAT", value: 500_000 }, 120_000)).toBe(120_000);
    expect(discountFor({ ...base, value: 100 }, 120_000)).toBe(120_000);
  });
  it("is zero on an empty bag", () => expect(discountFor(base, 0)).toBe(0));
  it("ignores the cap for flat coupons", () => expect(discountFor({ ...base, kind: "FLAT", value: 40_000, maxDiscountPaise: 10 }, 200_000)).toBe(40_000));
});

describe("evaluateCoupon", () => {
  it("accepts a good code and returns the discount", () => expect(evaluateCoupon(base, ctx())).toEqual({ ok: true, discountPaise: 20_000 }));
  it("rejects unknown and paused codes with the same wording", () => {
    const a = evaluateCoupon(null, ctx()), b = evaluateCoupon({ ...base, active: false }, ctx());
    expect(a).toMatchObject({ ok: false, reason: "not_found" });
    expect(b).toMatchObject({ ok: false, reason: "inactive" });
    expect((a as any).message).toBe((b as any).message);
  });
  it("respects the window, inclusive of the end instant", () => {
    expect(reason({ ...base, startsAt: new Date("2026-12-21T00:00:00Z") })).toBe("not_started");
    expect(reason({ ...base, endsAt: new Date("2026-12-19T00:00:00Z") })).toBe("expired");
    expect(reason({ ...base, endsAt: NOW })).toBe("ok");
    expect(reason({ ...base, startsAt: NOW })).toBe("ok");
  });
  it("enforces the total usage limit at the boundary", () => {
    const c = { ...base, usageLimit: 5 };
    expect(reason(c, { totalRedemptions: 4 })).toBe("ok");
    expect(reason(c, { totalRedemptions: 5 })).toBe("limit_reached");
  });
  it("enforces the per-shopper limit, and null means unlimited", () => {
    expect(reason(base, { userRedemptions: 1 })).toBe("already_used");
    expect(reason({ ...base, perUserLimit: 3 }, { userRedemptions: 2 })).toBe("ok");
    expect(reason({ ...base, perUserLimit: null }, { userRedemptions: 99 })).toBe("ok");
  });
  it("tells the shopper how much more to add for a minimum", () => {
    const v = evaluateCoupon({ ...base, minSubtotalPaise: 250_000 }, ctx());
    expect(v).toMatchObject({ ok: false, reason: "min_subtotal" });
    expect((v as any).message).toContain("₹500");
    expect((v as any).message).toContain("₹2,500");
    expect(reason({ ...base, minSubtotalPaise: 200_000 })).toBe("ok");
  });
  it("asks for items before a code on an empty bag", () => expect(reason(base, { subtotalPaise: 0 })).toBe("no_discount"));
});

describe("couponStatus and describeCoupon", () => {
  it("labels each state", () => {
    expect(couponStatus(base, NOW, 0)).toBe("active");
    expect(couponStatus({ ...base, active: false }, NOW, 0)).toBe("paused");
    expect(couponStatus({ ...base, endsAt: new Date("2026-01-01") }, NOW, 0)).toBe("expired");
    expect(couponStatus({ ...base, startsAt: new Date("2027-01-01") }, NOW, 0)).toBe("scheduled");
    expect(couponStatus({ ...base, usageLimit: 2 }, NOW, 2)).toBe("exhausted");
  });
  it("describes offers in rupees", () => {
    expect(describeCoupon(base)).toBe("10% off");
    expect(describeCoupon({ ...base, maxDiscountPaise: 50_000, minSubtotalPaise: 199_900 })).toBe("10% off, up to ₹500 on ₹1,999 or more");
    expect(describeCoupon({ ...base, kind: "FLAT", value: 30_000 })).toBe("₹300 off");
  });
});

describe("normaliseCode", () => { it("trims, uppercases and removes spaces", () => expect(normaliseCode("  welcome 10 ")).toBe("WELCOME10")); });

describe("CouponInput", () => {
  const ok = { code: "diwali-25", kind: "PERCENT", value: 25, maxDiscountPaise: 50_000 };
  it("normalises and applies safe defaults", () => {
    const r = CouponInput.parse(ok);
    expect(r).toMatchObject({ code: "DIWALI-25", value: 25, maxDiscountPaise: 50_000, minSubtotalPaise: 0, perUserLimit: 1, usageLimit: null, active: true, startsAt: null, endsAt: null });
  });
  it("treats blank form fields as 'no limit'", () => {
    const r = CouponInput.parse({ ...ok, usageLimit: "", perUserLimit: "", startsAt: "", endsAt: "", minSubtotalPaise: "" });
    expect(r).toMatchObject({ usageLimit: null, perUserLimit: null, startsAt: null, endsAt: null, minSubtotalPaise: 0 });
  });
  it("drops the cap on a flat coupon", () => expect(CouponInput.parse({ ...ok, kind: "FLAT", value: 20_000 }).maxDiscountPaise).toBeNull());
  const bad = (o: object) => { const r = CouponInput.safeParse({ ...ok, ...o }); return r.success ? "ok" : r.error.issues[0].message; };
  it("rejects bad input with plain messages", () => {
    expect(bad({ code: "a" })).toContain("3 to 24");
    expect(bad({ code: "has space!" })).toContain("3 to 24");
    expect(bad({ value: 101 })).toContain("more than 100");
    expect(bad({ value: 0 })).toContain("at least 1");
    expect(bad({ value: 2.5 })).toContain("whole number");
    expect(bad({ kind: "BOGO" })).toContain("percent or flat");
    expect(bad({ kind: "FLAT", value: 20_000_000 })).toContain("more than");
    expect(bad({ usageLimit: 0 })).toContain("1 or more");
    expect(bad({ startsAt: "2026-12-20", endsAt: "2026-12-19" })).toContain("after the start");
    expect(bad({ endsAt: "not a date" })).toContain("valid date");
  });
});
