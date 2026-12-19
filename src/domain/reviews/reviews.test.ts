import { describe, expect, it } from "vitest";
import { ReportInput, ReviewInput, aggregateReviews, bayesianAverage, defaultDisplayName, fitConsensus, moderationFor, screenReview } from "./model";
import { CRITERIA, MAX_COMPARE, compareHref, compareProducts, parseCompare, type CompareInput } from "../compare/engine";

describe("ReviewInput", () => {
  const ok = { rating: 4, displayName: "Asha R." };
  it("needs a rating and a sensible name", () => {
    expect(() => ReviewInput.parse({ displayName: "Asha" })).toThrow(/star rating/); expect(() => ReviewInput.parse({ ...ok, rating: 6 })).toThrow(); expect(() => ReviewInput.parse({ ...ok, rating: 3.5 })).toThrow();
    for (const bad of ["A", "x".repeat(31), "a@b.com", "<script>", "Asha\nRao"]) expect(() => ReviewInput.parse({ ...ok, displayName: bad })).toThrow();
    expect(ReviewInput.parse({ ...ok, displayName: "Ananya Iyer-Rao" }).displayName).toBe("Ananya Iyer-Rao");
  });
  it("normalises empty text and caps length", () => {
    expect(ReviewInput.parse({ ...ok, title: "  ", body: "" })).toMatchObject({ title: null, body: null });
    expect(() => ReviewInput.parse({ ...ok, body: "x".repeat(1001) })).toThrow(); expect(() => ReviewInput.parse({ ...ok, colourAccuracy: "weird" })).toThrow();
  });
  it("validates report reasons", () => { expect(ReportInput.parse({ reason: "spam" })).toEqual({ reason: "spam" }); expect(() => ReportInput.parse({ reason: "because" })).toThrow(); });
});

describe("display names", () => {
  it.each([["Asha Rao", "Asha R."], ["Asha", "Asha"], ["  asha  kumar  rao ", "asha R."], [null, "Verified buyer"], ["", "Verified buyer"]])("%j gives %s", (n, o) => expect(defaultDisplayName(n)).toBe(o));
});

describe("screenReview", () => {
  it("lets ordinary reviews through", () => expect(screenReview(["Lovely fit", "Paid 1299 for 2 shirts in 2026, sleeves slightly long."])).toEqual([]));
  it.each([
    [["visit www.cheapdeals.shop now"], "contains a link"], [["see https://x.in"], "contains a link"], [["buy at deals.com"], "contains a link"],
    [["mail me a@b.in"], "contains contact details"], [["call 98765 43210"], "contains contact details"], [["whatsapp +91-9876543210"], "contains contact details"],
    [["greeeeeeeeeat"], "repeated characters"], [["THIS SHIRT IS ABSOLUTELY TERRIBLE AND FADED"], "written in capitals"],
  ])("flags %j", (t, f) => expect(screenReview(t)).toContain(f));
  it("sends flagged or manual-mode reviews to a human", () => {
    expect(moderationFor("auto", [])).toBe("APPROVED"); expect(moderationFor("auto", ["contains a link"])).toBe("PENDING"); expect(moderationFor("manual", [])).toBe("PENDING");
  });
});

describe("aggregateReviews", () => {
  it("is empty-safe", () => expect(aggregateReviews([])).toMatchObject({ count: 0, average: null, fit: null, wouldBuyAgainPct: null }));
  it("averages to one decimal and tallies the distribution", () => {
    const a = aggregateReviews([{ rating: 5 }, { rating: 4 }, { rating: 4 }]);
    expect(a.average).toBe(4.3); expect(a.distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 2, 5: 1 }); expect(a.count).toBe(3);
  });
  it("shows a fit consensus and repurchase rate only from enough answers", () => {
    expect(aggregateReviews([{ rating: 4, fitRating: "runs_small" }, { rating: 4, fitRating: "runs_small" }]).fit).toBeNull();
    const a = aggregateReviews([{ rating: 4, fitRating: "runs_small", wouldBuyAgain: true }, { rating: 5, fitRating: "runs_small", wouldBuyAgain: true }, { rating: 3, fitRating: "true_to_size", wouldBuyAgain: false }]);
    expect(a.fit).toEqual({ runs_small: 2, true_to_size: 1, runs_large: 0, n: 3 }); expect(fitConsensus(a.fit!)).toEqual({ key: "runs_small", share: 67, n: 3 }); expect(a.wouldBuyAgainPct).toBe(67);
  });
  it("ignores out-of-range ratings", () => expect(aggregateReviews([{ rating: 0 }, { rating: 9 }, { rating: 5 }]).count).toBe(1));
  it("pulls small samples toward the prior", () => {
    expect(bayesianAverage(5, 1)).toBeLessThan(bayesianAverage(4.6, 50)); expect(bayesianAverage(4, 0)).toBe(3.5);
  });
});

const item = (o: Partial<CompareInput> & { slug: string }): CompareInput => ({ name: o.slug, brand: "B", pricePaise: 100000, inStock: true, fit: null, rating: { average: null, count: 0 }, seller: null, ...o });
const fit = (score: number) => ({ status: "ok" as const, score, confidence: "medium" as const, factors: [], missing: [], explanation: "" });

describe("compare params", () => {
  it("validates, dedupes and caps", () => {
    expect(parseCompare("a,b,a,../x,c,d")).toEqual(["a", "b", "c"]); expect(parseCompare("a", "b")).toEqual(["a", "b"]); expect(parseCompare("a,b,c", "d")).toHaveLength(MAX_COMPARE);
    expect(parseCompare(undefined)).toEqual([]); expect(compareHref(["a", "b"])).toBe("/compare?p=a,b");
  });
  it("weights sum to one", () => expect(CRITERIA.reduce((a, c) => a + c.weight, 0)).toBeCloseTo(1));
});

describe("compareProducts", () => {
  it("needs two products", () => expect(compareProducts([item({ slug: "a" })]).winner).toBeNull());
  it("the cheapest is not automatically the winner", () => {
    const r = compareProducts([item({ slug: "cheap", pricePaise: 80000, fit: fit(0.2), rating: { average: 3, count: 20 } }), item({ slug: "better", pricePaise: 120000, fit: fit(0.95), rating: { average: 4.7, count: 40 } })]);
    expect(r.winner).toBe("better"); expect(r.bestBy.price).toBe("cheap"); expect(r.used.map((c) => c.id)).toEqual(["fit", "reviews", "price"]);
  });
  it("skips criteria that are not known for every product, so data is never rewarded or punished", () => {
    const r = compareProducts([item({ slug: "a", pricePaise: 90000, fit: fit(0.9), rating: { average: 4.5, count: 10 } }), item({ slug: "b", pricePaise: 100000, rating: { average: 3.9, count: 12 } })]);
    expect(r.skipped.find((s) => s.id === "fit")?.reason).toMatch(/not available/); expect(r.used.map((c) => c.id)).toEqual(["reviews", "price"]); expect(r.winner).toBe("a");
  });
  it("skips criteria that are identical across products", () => {
    const r = compareProducts([item({ slug: "a", seller: { name: "S", verified: false } }), item({ slug: "b", seller: { name: "S", verified: false }, pricePaise: 90000 })]);
    expect(r.skipped.find((s) => s.id === "seller")?.reason).toMatch(/same/); expect(r.winner).toBeNull(); expect(r.explanation).toMatch(/do not differ/);
  });
  it("never names a sold-out product best", () => {
    const r = compareProducts([item({ slug: "gone", inStock: false, pricePaise: 70000, rating: { average: 5, count: 99 } }), item({ slug: "here", pricePaise: 100000, rating: { average: 4, count: 30 } })]);
    expect(r.winner).toBe("here");
    expect(compareProducts([item({ slug: "x", inStock: false, pricePaise: 1 }), item({ slug: "y", inStock: false, rating: { average: 4, count: 3 } })]).explanation).toMatch(/sold out/);
  });
  it("breaks exact ties on price", () => {
    const base = { fit: fit(0.5), rating: { average: 4, count: 10 } };
    expect(compareProducts([item({ slug: "a", ...base, pricePaise: 100000 }), item({ slug: "b", ...base, pricePaise: 100000 })]).winner).toBeNull();
  });
  it("explains what it used", () => {
    const r = compareProducts([item({ slug: "a", pricePaise: 90000, rating: { average: 4.8, count: 30 } }), item({ slug: "b", pricePaise: 120000, rating: { average: 3.2, count: 30 } })]);
    expect(r.explanation).toContain("best supported on verified reviews, price"); expect(r.explanation).toContain("leading on");
  });
});
