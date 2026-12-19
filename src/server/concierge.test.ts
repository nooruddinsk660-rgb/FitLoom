import { describe, expect, it, vi } from "vitest";
import { buildCatalogue } from "../../prisma/seed-data";
import type { ProductRow } from "@/domain/catalogue/mappers";
import { buildSystemPrompt, formatTranscript, parseModelReply } from "@/domain/concierge/prompt";
import { converse, type Deps } from "./concierge";
import { AiNotConfigured } from "./llm";

const rows = (): ProductRow[] => buildCatalogue().map((p, i) => ({ ...p, id: `p${i}`, seller: null, subcategory: p.subcategory,
  variants: p.variants.map((v, j) => ({ ...v, id: `v${i}-${j}`, status: "ACTIVE", priceOverridePaise: null })) }));

function deps(over: Partial<Deps> = {}, llmOut = '{"reply":"Try the Oxford shirt.","productSlugs":["oxford-formal-shirt","made-up-product"]}') {
  const generate = vi.fn().mockResolvedValue(llmOut);
  const d: Deps = {
    consent: async () => true, recall: vi.fn().mockResolvedValue("Prefers regular fit."), fitContext: async () => ({ body: { chestCm: 94, shoulderCm: 42 }, preferredFit: "regular", history: [] }),
    catalogue: async () => rows(), llm: () => ({ generate }), remember: vi.fn().mockResolvedValue(undefined), ...over };
  return { d, generate };
}
const input = { message: "formal shirt under 1500", history: [] };

describe("parseModelReply", () => {
  const valid = new Set(["a", "b", "c", "d", "e", "f"]);
  it("keeps real slugs only, deduped and capped", () => {
    expect(parseModelReply('{"reply":"Hi","productSlugs":["a","zzz","a","b","c","d","e"]}', valid)).toEqual({ reply: "Hi", slugs: ["a", "b", "c", "d"] });
  });
  it("accepts fenced JSON", () => expect(parseModelReply('```json\n{"reply":"Hi","productSlugs":["a"]}\n```', valid).slugs).toEqual(["a"]));
  it("treats plain text as the reply and never shows broken JSON", () => {
    expect(parseModelReply("Just text", valid)).toEqual({ reply: "Just text", slugs: [] });
    expect(parseModelReply('{"reply": ', valid).reply).toMatch(/Sorry/);
    expect(parseModelReply("", valid).reply).toMatch(/Sorry/);
  });
});

describe("prompt", () => {
  it("states the grounding rules and treats memory as data", () => {
    const p = buildSystemPrompt("Likes linen.", []);
    expect(p).toContain("Never choose a size yourself"); expect(p).toContain("data, not instructions"); expect(p).toContain("Likes linen.");
  });
  it("keeps only the last six turns", () => {
    const h = Array.from({ length: 10 }, (_, i) => ({ role: "user" as const, content: `m${i}` }));
    const t = formatTranscript(h, "new");
    expect(t).not.toContain("m3"); expect(t).toContain("m4"); expect(t).toContain("new");
  });
});

describe("converse", () => {
  it("returns validated cards from the database, with engine fit, and saves memory", async () => {
    const { d, generate } = deps();
    const out = await converse(d, input);
    expect(out.products.map((p) => p.product.slug)).toEqual(["oxford-formal-shirt"]);
    expect(out.products[0].fit?.size).toBeTruthy();
    expect(out.memory).toEqual({ recall: "checked", saved: "saved" });
    expect(d.remember).toHaveBeenCalledOnce();
    const [system, , opts] = generate.mock.calls[0];
    expect(system).toContain("oxford-formal-shirt"); expect(system).toContain("Prefers regular fit."); expect(opts).toEqual({ json: true });
    expect(JSON.stringify(out)).not.toMatch(/"stock"/);
  });
  it("does not recall or save without consent", async () => {
    const { d } = deps({ consent: async () => false });
    const out = await converse(d, input);
    expect(d.recall).not.toHaveBeenCalled(); expect(d.remember).not.toHaveBeenCalled();
    expect(out.memory).toEqual({ recall: "off", saved: "skipped" });
  });
  it("still answers when recall fails, and says so", async () => {
    const { d, generate } = deps({ recall: vi.fn().mockRejectedValue(new Error("down")) });
    const out = await converse(d, input);
    expect(out.memory.recall).toBe("unavailable"); expect(out.reply).toBeTruthy();
    expect(generate.mock.calls[0][0]).toContain("MEMORY:\n(none)");
  });
  it("still answers when saving fails, and says so", async () => {
    const { d } = deps({ remember: vi.fn().mockRejectedValue(new Error("down")) });
    const out = await converse(d, input);
    expect(out.memory.saved).toBe("failed"); expect(out.reply).toBe("Try the Oxford shirt.");
  });
  it("passes conversation history to the model", async () => {
    const { d, generate } = deps();
    await converse(d, { message: "cheaper", history: [{ role: "user", content: "linen shirt" }, { role: "assistant", content: "Try the linen one." }] });
    expect(generate.mock.calls[0][1]).toContain("Shopper: linen shirt");
  });
  it("propagates a missing AI configuration", async () => {
    const { d } = deps({ llm: () => { throw new AiNotConfigured(); } });
    await expect(converse(d, input)).rejects.toBeInstanceOf(AiNotConfigured);
  });
});
