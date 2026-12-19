import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConciergeChat, SUGGESTIONS } from "./ConciergeChat";
import { MemorySwitch } from "./MemorySwitch";

describe("ConciergeChat", () => {
  it("opens with suggestions, a labelled input and a disabled send button", () => {
    const out = html(<ConciergeChat />);
    for (const s of SUGGESTIONS) expect(out).toContain(s);
    expect(out).toContain('role="log"'); expect(out).toContain("Message the concierge"); expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Send</);
  });
});
describe("MemorySwitch", () => {
  it("explains the current state", () => {
    expect(html(<MemorySwitch initial />)).toContain("saved to your private memory");
    expect(html(<MemorySwitch initial={false} />)).toContain("Nothing is recalled or saved");
  });
});
