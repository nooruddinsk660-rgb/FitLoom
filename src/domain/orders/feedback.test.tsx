import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { recommendSize } from "@/domain/fit-engine/engine";
import { FeedbackForm } from "@/components/orders/FeedbackForm";
import { statusLabel } from "@/domain/checkout/status";
import { FeedbackInput, canGiveFeedback, deriveOutcome, describeFeedback, feedbackMemoryText, summariseOrder } from "./feedback";

describe("FeedbackInput", () => {
  it("needs at least one answer", () => { expect(() => FeedbackInput.parse({})).toThrow(/at least one/); expect(() => FeedbackInput.parse({ note: "hello" })).toThrow(); });
  it("accepts partial answers and normalises the note", () => expect(FeedbackInput.parse({ shoulder: "tight", note: "  " })).toEqual({ shoulder: "tight", note: null }));
  it("rejects unknown options", () => { expect(() => FeedbackInput.parse({ fitRating: "huge" })).toThrow(); expect(() => FeedbackInput.parse({ note: "x".repeat(201), fitRating: "true_to_size" })).toThrow(); });
});

describe("deriveOutcome", () => {
  it.each([
    [{ fitRating: "runs_small" }, "too_tight"], [{ shoulder: "tight" }, "too_tight"], [{ comfort: "restrictive" }, "too_tight"],
    [{ fitRating: "runs_large" }, "too_loose"], [{ shoulder: "loose" }, "too_loose"],
    [{ fitRating: "true_to_size", comfort: "comfortable" }, "kept"], [{}, "kept"],
    [{ fitRating: "runs_small", shoulder: "loose" }, "too_tight"], [{ fitRating: "runs_large", shoulder: "tight" }, "too_loose"],
    [{ comfort: "restrictive", shoulder: "loose" }, "kept"], [{ fitRating: "runs_small", comfort: "restrictive", shoulder: "loose" }, "too_tight"],
  ] as const)("%j gives %s", (f, o) => expect(deriveOutcome(f as any)).toBe(o));
});

describe("feedback loop", () => {
  const sizes = [["S", 0, 100, 42], ["M", 1, 106, 44], ["L", 2, 112, 46]].map(([size, order, chestCm, shoulderCm]) => ({ size: size as string, order: order as number, inStock: true, chestCm: chestCm as number, shoulderCm: shoulderCm as number }));
  const product = { cut: "regular" as const, stretch: 0, brand: "Tantu", sizes };
  it("a tight-shoulder review of size M moves the next suggestion up", () => {
    const outcome = deriveOutcome({ shoulder: "tight" });
    expect(recommendSize({ body: {}, history: [{ brand: "Tantu", sizeOrder: 1, outcome }], product }).recommendedSize).toBe("L");
  });
  it("a comfortable review keeps the same size", () => {
    const outcome = deriveOutcome({ fitRating: "true_to_size", comfort: "comfortable" });
    expect(recommendSize({ body: {}, history: [{ brand: "Tantu", sizeOrder: 1, outcome }], product }).recommendedSize).toBe("M");
  });
});

describe("text helpers", () => {
  const f = FeedbackInput.parse({ fitRating: "runs_small", shoulder: "tight", sleeve: "long", wouldBuyAgain: false, note: "great colour" });
  it("describes feedback", () => expect(describeFeedback(f)).toBe("Fit: runs small, shoulders: too tight, sleeves: too long, would buy again: no"));
  it("writes a memory sentence naming product, brand and size", () => {
    const t = feedbackMemoryText({ productName: "Oxford Shirt", brand: "Tantu", size: "M", feedback: f, updated: false });
    expect(t).toContain("Oxford Shirt by Tantu in size M"); expect(t).toContain("Their note: great colour");
    expect(feedbackMemoryText({ productName: "x", brand: "y", size: "L", feedback: f, updated: true })).toContain("updated their feedback");
  });
  it("only paid and delivered orders can be reviewed", () => {
    expect(canGiveFeedback("PAID", "DELIVERED")).toBe(true);
    for (const f of ["PROCESSING", "SHIPPED", "CANCELLED"]) expect(canGiveFeedback("PAID", f)).toBe(false);
    for (const s of ["PENDING_PAYMENT", "EXPIRED", "CANCELLED", "REFUNDED", "REFUND_REQUIRED"]) expect(canGiveFeedback(s, "DELIVERED")).toBe(false);
  });
  it("summarises orders and labels statuses", () => {
    expect(summariseOrder([{ productName: "A", qty: 1 }])).toBe("A"); expect(summariseOrder([{ productName: "A", qty: 1 }, { productName: "B", qty: 2 }, { productName: "C", qty: 1 }])).toBe("A and 2 more");
    expect(statusLabel("PENDING_PAYMENT")).toBe("Awaiting payment"); expect(statusLabel("PAID")).toBe("Paid");
  });
});

describe("FeedbackForm", () => {
  it("invites feedback when none exists", () => { const out = html(<FeedbackForm orderId="o1" itemId="i1" />); expect(out).toContain("How did it fit?"); expect(out).toContain("Save feedback"); });
  it("shows and pre-selects saved answers", () => {
    const out = html(<FeedbackForm orderId="o1" itemId="i1" initial={{ shoulder: "tight", note: "snug" }} />);
    expect(out).toContain("Your feedback (edit)"); expect(out).toContain("Shoulders: too tight"); expect(out).toMatch(/value="tight"[^>]*checked|checked[^>]*value="tight"/);
  });
});
