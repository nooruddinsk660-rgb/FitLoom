import { recommendSize } from "@/domain/fit-engine/engine";
import type { FitInput } from "@/domain/fit-engine/types";
import { toProductFit, toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { buildSystemPrompt, compactProduct, formatTranscript, parseModelReply, type Turn } from "@/domain/concierge/prompt";
import type { LlmProvider } from "./llm";

export interface Deps {
  consent(): Promise<boolean>;
  recall(cue: string): Promise<string>;
  fitContext(): Promise<Omit<FitInput, "product">>;
  catalogue(): Promise<ProductRow[]>;
  llm(): LlmProvider;
  remember(text: string, summary: string): Promise<void>;
}
export type RecallStatus = "off" | "checked" | "unavailable";
export type SaveStatus = "saved" | "skipped" | "failed";

/** Orchestration with injected dependencies, so every failure path is testable without a database or network. */
export async function converse(d: Deps, input: { message: string; history: Turn[] }) {
  const consent = await d.consent();

  let briefing = "";
  let recall: RecallStatus = "off";
  if (consent) {
    try { briefing = await d.recall(input.message); recall = "checked"; }
    catch (e) { console.error("memory recall failed", e); recall = "unavailable"; }
  }

  const [fitCtx, products] = await Promise.all([d.fitContext(), d.catalogue()]);
  const fits = new Map(products.map((p) => [p.slug, recommendSize({ ...fitCtx, product: toProductFit(p) })]));
  const lines = products.map((p) => compactProduct(p, fits.get(p.slug)!));

  const raw = await d.llm().generate(buildSystemPrompt(briefing, lines), formatTranscript(input.history, input.message), { json: true });
  const { reply, slugs } = parseModelReply(raw, new Set(products.map((p) => p.slug)));

  let saved: SaveStatus = "skipped";
  if (consent) {
    try { await d.remember(`User: ${input.message}\nAssistant: ${reply}`, input.message.slice(0, 120)); saved = "saved"; }
    catch (e) { console.error("memory write failed", e); saved = "failed"; }
  }

  // Cards come from the database, not from the model's words.
  const shown = slugs.map((s) => products.find((p) => p.slug === s)!).map((p) => {
    const f = fits.get(p.slug)!;
    return { product: toPublicProduct(p), fit: f.status === "ok" ? { size: f.recommendedSize!, confidence: f.confidence } : null };
  });
  return { reply, products: shown, memory: { recall, saved } };
}
export type ConciergeResponse = Awaited<ReturnType<typeof converse>>;
