import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildCatalogue } from "../../../prisma/seed-data";
import { CompareTable } from "@/components/compare/CompareTable";
import { ProductCard } from "@/components/shop/ProductCard";
import { toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { compareProducts, type CompareInput } from "@/domain/compare/engine";
import { aggregateReviews, fitConsensus } from "@/domain/reviews/model";
import type { Comparison } from "@/server/compare";
import { ReviewForm } from "./ReviewForm";
import { ReviewSummaryBars, ReviewsSection } from "./ReviewsSection";
import { StarRating } from "./StarRating";

const pub = (slug: string) => { const p = buildCatalogue().find((x) => x.slug === slug)!; return toPublicProduct({ ...p, id: slug, seller: { name: "FitLoom Demo Seller", verified: false }, variants: p.variants.map((v, i) => ({ ...v, id: `${slug}${i}`, status: "ACTIVE", priceOverridePaise: null })) } as ProductRow); };
const rows = [{ rating: 5, fitRating: "runs_small", wouldBuyAgain: true }, { rating: 4, fitRating: "runs_small", wouldBuyAgain: true }, { rating: 4, fitRating: "true_to_size", wouldBuyAgain: false }];
const summary = aggregateReviews(rows);
const review = { id: "r1", rating: 4, title: "Good shirt", body: "Sleeves a little long.", colourAccuracy: "accurate", displayName: "Asha R.", size: "M", createdAt: "2026-12-10T10:00:00Z",
  fit: { fitRating: "runs_small", comfort: null, shoulder: "tight", sleeve: null, fabric: null, wouldBuyAgain: true } };

describe("StarRating", () => it("is announced as a number out of five", () => expect(html(<StarRating value={4.3} />)).toContain('aria-label="4.3 out of 5 stars"')));

describe("ReviewSummaryBars", () => {
  it("shows the average, breakdown, fit consensus and repurchase rate", () => {
    const out = html(<ReviewSummaryBars summary={summary} />);
    expect(out).toContain("4.3"); expect(out).toContain("3 verified reviews"); expect(out).toContain("5 stars"); expect(out).toContain("67% of 3 reviewers say it runs small"); expect(out).toContain("67% would buy it again");
  });
  it("renders nothing without reviews", () => expect(html(<ReviewSummaryBars summary={aggregateReviews([])} />)).toBe(""));
  it("holds back a consensus when there are too few fit answers", () => expect(html(<ReviewSummaryBars summary={aggregateReviews([{ rating: 5, fitRating: "runs_small" }])} />)).not.toContain("reviewers say"));
});

describe("ReviewsSection", () => {
  const initial = { reviews: [review], total: 1, page: 1, pages: 1 };
  it("marks reviews as verified, shows the size bought and the reviewer's fit answers", () => {
    const out = html(<ReviewsSection slug="oxford" summary={summary} initial={initial} signedIn={false} />);
    expect(out).toContain("Verified purchase"); expect(out).toContain("Bought size M"); expect(out).toContain("Colour: matches the photos"); expect(out).toContain("Fit: runs small, shoulders: too tight, would buy again: yes");
    expect(out).toContain("Asha R."); expect(out).not.toContain("Report this review");
  });
  it("offers reporting only to signed-in shoppers", () => expect(html(<ReviewsSection slug="oxford" summary={summary} initial={initial} signedIn />)).toContain("Report this review"));
  it("has an honest empty state that points to orders", () => {
    const out = html(<ReviewsSection slug="oxford" summary={aggregateReviews([])} initial={{ reviews: [], total: 0, page: 1, pages: 1 }} signedIn />);
    expect(out).toContain("No reviews yet"); expect(out).toContain('href="/orders"');
  });
});

describe("ReviewForm", () => {
  it("explains what is published and requires a rating", () => {
    const out = html(<ReviewForm orderId="o1" itemId="i1" initial={null} defaultName="Asha R." />);
    expect(out).toContain("Write a public review"); expect(out).toContain('value="Asha R."'); expect(out).toContain("Your email is never shown"); expect(out.match(/name="rating"[^>]*required/g)).toHaveLength(5);
  });
  it("shows the status of an existing review and offers removal", () => {
    const out = html(<ReviewForm orderId="o1" itemId="i1" defaultName="x" initial={{ rating: 4, title: null, body: "Nice", colourAccuracy: null, displayName: "Asha R.", status: "PENDING" }} />);
    expect(out).toContain("Your review: 4 out of 5 (edit)"); expect(out).toContain("Waiting for approval"); expect(out).toContain("Remove my review"); expect(out).toContain("Update review");
  });
});

describe("ProductCard rating", () => {
  it("shows stars and count only when there are reviews", () => {
    expect(html(<ProductCard p={pub("oxford-formal-shirt")} rating={{ average: 4.3, count: 12 }} />)).toContain("(12)");
    expect(html(<ProductCard p={pub("oxford-formal-shirt")} rating={{ average: 0, count: 0 }} />)).not.toContain("out of 5");
  });
});

describe("CompareTable", () => {
  const a = pub("oxford-formal-shirt"), b = pub("slim-poplin-shirt");
  const fit = { status: "ok" as const, recommendedSize: "M", score: 0.9, confidence: "medium" as const, factors: [], missing: [], explanation: "" };
  const make = (signedIn: boolean, withFit: boolean): Comparison => {
    const inputs: CompareInput[] = [
      { slug: a.slug, name: a.name, brand: a.brand, pricePaise: a.pricePaise, inStock: true, seller: a.seller, fit: signedIn && withFit ? fit : null, rating: { average: 4.6, count: 20 } },
      { slug: b.slug, name: b.name, brand: b.brand, pricePaise: b.pricePaise, inStock: true, seller: b.seller, fit: signedIn && withFit ? { ...fit, score: 0.4 } : null, rating: { average: 3.8, count: 15 } }];
    const sums = [aggregateReviews(rows), aggregateReviews([])];
    return { products: [a, b], inputs, summaries: sums, consensus: [fitConsensus(sums[0].fit!), null], missing: [], signedIn, result: compareProducts(inputs) };
  };
  it("names the best supported product, explains the basis and links removal", () => {
    const out = html(<CompareTable c={make(true, true)} />);
    expect(out).toContain("Best supported choice"); expect(out).toContain("Best supported</p>"); expect(out).toContain("Based on:"); expect(out).toContain("Weights are our stated judgement");
    expect(out).toContain(`href="/compare?p=${b.slug}"`); expect(out).toContain(`href="/compare?p=${a.slug}"`); expect(out).toContain("Return policy");
  });
  it("highlights the lowest price and shows reviewer fit consensus", () => {
    const out = html(<CompareTable c={make(true, true)} />);
    expect(out).toContain("Lowest price"); expect(out).toContain("bg-claret-tint"); expect(out).toContain("67% say it runs small"); expect(out).toContain("Not enough reviews");
  });
  it("tells signed-out shoppers to sign in and signed-in ones without data to add measurements", () => {
    expect(html(<CompareTable c={make(false, false)} />)).toContain("Sign in to see");
    const out = html(<CompareTable c={make(true, false)} />);
    expect(out).toContain("Add measurements"); expect(out).toContain("Not used:"); expect(out).toContain("fit for you (not available for every product)");
  });
});
