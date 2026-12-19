import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoryInput, ProfileInput, emptyProfile, historyMemoryText, profileMemoryText, profileToBody, sizeOrderOf } from "./model";
import { recommendSize } from "../fit-engine/engine";
import { PassportForm } from "@/components/passport/PassportForm";
import { HistoryManager } from "@/components/passport/HistoryManager";

describe("ProfileInput", () => {
  it("treats blank strings as null and applies defaults", () => {
    const p = ProfileInput.parse({ chestCm: "", budgetMin: "", styles: ["Minimal"] });
    expect(p.chestCm).toBeNull(); expect(p.budgetMin).toBeNull(); expect(p.styles).toEqual(["Minimal"]); expect(p.fabrics).toEqual([]);
  });
  it("coerces numeric strings from forms", () => expect(ProfileInput.parse({ chestCm: "98.5", budgetMax: "1500" })).toMatchObject({ chestCm: 98.5, budgetMax: 1500 }));
  it("rejects impossible values and unknown options", () => {
    expect(() => ProfileInput.parse({ chestCm: 5 })).toThrow();
    expect(() => ProfileInput.parse({ shoulderCm: 400 })).toThrow();
    expect(() => ProfileInput.parse({ styles: ["Hacker"] })).toThrow();
    expect(() => ProfileInput.parse({ categories: ["../etc"] })).toThrow();
    expect(() => ProfileInput.parse({ budgetMin: 2000, budgetMax: 500 })).toThrow(/Minimum budget/);
  });
});

describe("history", () => {
  it("maps letter sizes onto catalogue order", () => { expect(sizeOrderOf("m")).toBe(1); expect(sizeOrderOf("XXL")).toBe(4); expect(sizeOrderOf("34")).toBeNull(); });
  it("validates and normalises entries", () => {
    expect(HistoryInput.parse({ brand: " Tantu ", size: "l", outcome: "too_tight", note: "" })).toEqual({ brand: "Tantu", size: "L", outcome: "too_tight", note: null });
    expect(() => HistoryInput.parse({ brand: "X", size: "34", outcome: "kept" })).toThrow(/letter size/);
    expect(() => HistoryInput.parse({ brand: "X", size: "M", outcome: "loved" })).toThrow();
  });
});

describe("memory text", () => {
  it("never includes measurements and skips when empty", () => {
    const p = ProfileInput.parse({ preferredFit: "regular", dislikes: ["Tight shoulders"], chestCm: 98, budgetMax: 1500 });
    const t = profileMemoryText(p, "2026-12-11")!;
    expect(t).toContain("prefers regular fit"); expect(t).toContain("tight shoulders"); expect(t).toContain("up to Rs 1500");
    expect(t).not.toMatch(/98|chest/i);
    expect(profileMemoryText(emptyProfile())).toBeNull();
  });
  it("describes outcomes", () => expect(historyMemoryText({ brand: "Tantu", size: "M", outcome: "too_tight", note: "shoulders" })).toBe("The shopper reported that size M from Tantu was too tight. Their note: shoulders"));
});

describe("engine wiring", () => {
  it("real body data and history change the recommendation", () => {
    const sizes = [["S", 0, 100, 42], ["M", 1, 106, 44], ["L", 2, 112, 46]].map(([size, order, chestCm, shoulderCm]) => ({ size: size as string, order: order as number, inStock: true, chestCm: chestCm as number, shoulderCm: shoulderCm as number }));
    const product = { cut: "regular" as const, stretch: 0, brand: "Tantu", sizes };
    const none = recommendSize({ body: {}, history: [], product });
    const withBody = recommendSize({ body: profileToBody(ProfileInput.parse({ chestCm: 100, shoulderCm: 44 })), preferredFit: "regular", history: [], product });
    expect(none.status).toBe("insufficient_data");
    expect(withBody.status).toBe("ok");
    const tightM = recommendSize({ body: {}, history: [{ brand: "Tantu", sizeOrder: 1, outcome: "too_tight" }], product });
    expect(tightM.recommendedSize).toBe("L");
  });
});

describe("components", () => {
  it("PassportForm reflects saved values", () => {
    const profile = ProfileInput.parse({ preferredFit: "slim", styles: ["Formal"], chestCm: 98, budgetMax: 1500 });
    const out = html(<PassportForm profile={profile} brandOptions={["Tantu"]} />);
    expect(out).toMatch(/value="slim"[^>]*checked|checked[^>]*value="slim"/);
    expect(out).toMatch(/value="Formal"[^>]*checked|checked[^>]*value="Formal"/);
    expect(out).toContain('value="98"'); expect(out).toContain("not sent to the AI memory");
  });
  it("HistoryManager lists entries and an empty state", () => {
    const e = { id: "1", brand: "Tantu", size: "M", outcome: "too_tight" as const, note: "shoulders", source: "self_reported", createdAt: "2026-12-11T00:00:00Z" };
    expect(html(<HistoryManager initial={[e]} />)).toContain("Too tight");
    expect(html(<HistoryManager initial={[]} />)).toContain("No purchases recorded yet.");
  });
});
