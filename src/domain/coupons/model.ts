import { z } from "zod";
import { inr } from "@/lib/cn";

export const COUPON_KINDS = ["PERCENT", "FLAT"] as const;
export type CouponKind = (typeof COUPON_KINDS)[number];

/** `value` is a whole percent for PERCENT and paise for FLAT. */
export interface CouponRecord {
  id: string; code: string; kind: CouponKind; value: number;
  maxDiscountPaise: number | null; minSubtotalPaise: number;
  startsAt: Date | null; endsAt: Date | null;
  usageLimit: number | null; perUserLimit: number | null; active: boolean;
}

export const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;
export const normaliseCode = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, "");

export type CouponReason = "not_found" | "inactive" | "not_started" | "expired" | "limit_reached" | "already_used" | "min_subtotal" | "no_discount";
export type CouponVerdict = { ok: true; discountPaise: number } | { ok: false; reason: CouponReason; message: string };
export interface CouponContext { subtotalPaise: number; now: Date; totalRedemptions: number; userRedemptions: number }

/** Discount on the goods only (never shipping), whole paise, never more than the subtotal. */
export function discountFor(c: Pick<CouponRecord, "kind" | "value" | "maxDiscountPaise">, subtotalPaise: number): number {
  const raw = c.kind === "PERCENT" ? Math.floor((subtotalPaise * c.value) / 100) : c.value;
  const capped = c.kind === "PERCENT" && c.maxDiscountPaise != null ? Math.min(raw, c.maxDiscountPaise) : raw;
  return Math.max(0, Math.min(capped, subtotalPaise));
}

/**
 * The one rule book for coupons. The bag uses it to preview, and checkout uses it again inside the
 * order transaction (with the coupon row locked) so limits cannot be beaten by racing requests.
 */
export function evaluateCoupon(c: CouponRecord | null, ctx: CouponContext): CouponVerdict {
  const no = (reason: CouponReason, message: string): CouponVerdict => ({ ok: false, reason, message });
  if (!c) return no("not_found", "That code isn't valid.");
  if (!c.active) return no("inactive", "That code isn't valid.");
  if (c.startsAt && ctx.now.getTime() < c.startsAt.getTime()) return no("not_started", "That code isn't active yet.");
  if (c.endsAt && ctx.now.getTime() > c.endsAt.getTime()) return no("expired", "That code has expired.");
  if (c.usageLimit != null && ctx.totalRedemptions >= c.usageLimit) return no("limit_reached", "That code has been fully claimed.");
  if (c.perUserLimit != null && ctx.userRedemptions >= c.perUserLimit) return no("already_used", "You've already used that code.");
  if (ctx.subtotalPaise <= 0) return no("no_discount", "Add items to your bag before applying a code.");
  if (ctx.subtotalPaise < c.minSubtotalPaise)
    return no("min_subtotal", `Add ${inr(c.minSubtotalPaise - ctx.subtotalPaise)} more to use this code (minimum ${inr(c.minSubtotalPaise)}).`);
  const discountPaise = discountFor(c, ctx.subtotalPaise);
  if (discountPaise <= 0) return no("no_discount", "That code doesn't apply to your bag.");
  return { ok: true, discountPaise };
}

export type CouponStatus = "active" | "paused" | "scheduled" | "expired" | "exhausted";
export function couponStatus(c: CouponRecord, now: Date, totalRedemptions: number): CouponStatus {
  if (!c.active) return "paused";
  if (c.endsAt && now.getTime() > c.endsAt.getTime()) return "expired";
  if (c.startsAt && now.getTime() < c.startsAt.getTime()) return "scheduled";
  if (c.usageLimit != null && totalRedemptions >= c.usageLimit) return "exhausted";
  return "active";
}

export function describeCoupon(c: Pick<CouponRecord, "kind" | "value" | "maxDiscountPaise" | "minSubtotalPaise">): string {
  const off = c.kind === "PERCENT" ? `${c.value}% off${c.maxDiscountPaise != null ? `, up to ${inr(c.maxDiscountPaise)}` : ""}` : `${inr(c.value)} off`;
  return c.minSubtotalPaise > 0 ? `${off} on ${inr(c.minSubtotalPaise)} or more` : off;
}

// ---- admin input -------------------------------------------------------------------------------------------
const blankToNull = (v: unknown) => (v === "" || v === undefined || v === null ? null : v);
const optionalCount = z.preprocess(blankToNull, z.coerce.number().int("Use a whole number.").min(1, "Use 1 or more.").max(1_000_000).nullable());
const optionalDate = z.preprocess(blankToNull, z.coerce.date({ invalid_type_error: "Enter a valid date." }).nullable());
const optionalPaise = z.preprocess(blankToNull, z.coerce.number().int("Use whole paise.").min(1, "Use 1 paise or more.").max(10_000_000).nullable());

export const CouponInput = z.object({
  code: z.string({ required_error: "code is required." }).transform(normaliseCode).refine((c) => CODE_RE.test(c), "Code must be 3 to 24 letters, numbers, - or _."),
  kind: z.enum(COUPON_KINDS, { errorMap: () => ({ message: "Choose percent or flat." }) }),
  value: z.coerce.number({ invalid_type_error: "Enter the discount." }).int("Use a whole number.").min(1, "The discount must be at least 1."),
  maxDiscountPaise: optionalPaise.default(null),
  minSubtotalPaise: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int("Use whole paise.").min(0).max(100_000_000)),
  startsAt: optionalDate.default(null),
  endsAt: optionalDate.default(null),
  usageLimit: optionalCount.default(null),
  perUserLimit: optionalCount.default(1),
  active: z.boolean().default(true),
}).superRefine((c, ctx) => {
  if (c.kind === "PERCENT" && c.value > 100) ctx.addIssue({ code: "custom", path: ["value"], message: "A percentage can't be more than 100." });
  if (c.kind === "FLAT" && c.value > 10_000_000) ctx.addIssue({ code: "custom", path: ["value"], message: "A flat discount can't be more than ₹1,00,000." });
  if (c.startsAt && c.endsAt && c.endsAt.getTime() <= c.startsAt.getTime()) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "The end must be after the start." });
}).transform((c) => ({ ...c, maxDiscountPaise: c.kind === "PERCENT" ? c.maxDiscountPaise : null }));
export type CouponDraft = z.output<typeof CouponInput>;
