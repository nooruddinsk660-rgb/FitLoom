import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActivityPanel } from "./ActivityPanel";
import { DangerZone } from "./DangerZone";
import { MemoryConstellation } from "./MemoryConstellation";
import { MemoryList } from "./MemoryList";
import { MemorySummary } from "./MemorySummary";

const page = { items: [{ id: 1, text: "Prefers regular fit", kind: "pref", status: "current", when: "2026-12-01T00:00:00Z", quote: null }, { id: 2, text: "Wears size L", kind: "detail", status: "clash", when: null, quote: null }], total: 2, next: 25, counts: { pref: 1, detail: 1 } };

describe("MemoryList", () => {
  it("lists memories with tabs, counts and per-item controls", () => {
    const out = html(<MemoryList initial={page} />);
    expect(out).toContain("Prefers regular fit"); expect(out).toContain("Preferences (1)"); expect(out).toContain("2 memories");
    expect(out).toContain("Where this came from"); expect(out).toContain(">Correct<"); expect(out).toContain(">Remove<"); expect(out).toContain("Disagrees with another memory"); expect(out).toContain("Load more");
  });
  it("is explicit when the memory service is unavailable", () => {
    const out = html(<MemoryList initial={null} />);
    expect(out).toContain("unavailable right now"); expect(out).toContain("Everything else on this page still works"); expect(out).toContain("Try again");
  });
  it("has an empty state that explains how memories appear", () => {
    expect(html(<MemoryList initial={{ items: [], total: 0, next: null, counts: {} }} />)).toContain("Nothing remembered here yet");
  });
});

describe("ActivityPanel", () => {
  it("shows what happened and why", () => {
    const out = html(<ActivityPanel rows={[{ action: "correct", summary: "Memory 4 corrected", createdAt: new Date("2026-12-12T08:00:00Z") }]} />);
    expect(out).toContain("Memory corrected"); expect(out).toContain("Memory 4 corrected"); expect(out).toContain("never used");
  });
  it("has an empty state", () => expect(html(<ActivityPanel rows={[]} />)).toContain("No activity yet"));
});

describe("DangerZone", () => {
  it("disables both destructive buttons until the phrase is typed, and says what is kept", () => {
    const out = html(<DangerZone />);
    expect(out.match(/<button[^>]*disabled=""[^>]*>(Forget everything|Erase my data)/g)).toHaveLength(2);
    expect(out).toContain("FORGET MY MEMORY"); expect(out).toContain("ERASE MY DATA"); expect(out).toContain("Your orders and payment records are kept"); expect(out).toContain("cannot be undone");
  });
});

describe("MemorySummary", () => it("starts with the question as the button", () => expect(html(<MemorySummary />)).toContain("What do you remember about me?")));

describe("MemoryConstellation", () => {
  it("renders real memories with accessible labels, shapes legend and clash indicator", () => {
    const out = html(<MemoryConstellation initial={page} />);
    expect(out).toContain("Prefers regular fit");
    expect(out).toContain("Wears size L");
    expect(out).toContain("disagrees with another memory");
    expect(out).toContain("Solid line: same type. Dashed line: saved the same day.");
    expect(out).toContain("Showing 2 memories, 1 flagged for review");
  });
  it("shows an honest empty field when there are no memories", () => {
    const out = html(<MemoryConstellation initial={{ items: [], total: 0, next: null, counts: {} }} />);
    expect(out).toContain("Your memory field is empty");
    expect(out).toContain("Showing 0 memories");
  });
  it("is honest when the memory service is unavailable", () => {
    const out = html(<MemoryConstellation initial={null} />);
    expect(out).toContain("Memory map unavailable right now");
    expect(out).toContain("No placeholder memories");
  });
});
