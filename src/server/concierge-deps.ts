import { db } from "@/lib/db";
import { shopperSpace } from "@/lib/geniffy";
import type { ProductRow } from "@/domain/catalogue/mappers";
import type { Deps } from "./concierge";
import { getConsent, loadFitContext } from "./fit-passport";
import { getLlm } from "./llm";

/** Real wiring (database, Geniffy, Gemini). Kept apart from converse() so the logic can be tested without them. */
export function defaultDeps(userId: string): Deps {
  const mem = () => shopperSpace(userId);
  return {
    consent: () => getConsent(userId),
    recall: (cue) => mem().briefing({ cue }),
    fitContext: () => loadFitContext(userId),
    catalogue: async () => (await db.product.findMany({ where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" }, take: 40,
      include: { variants: { where: { status: "ACTIVE" } }, seller: true } })) as unknown as ProductRow[],
    llm: getLlm,
    remember: async (text, summary) => {
      await mem().memories.add(text); // not awaiting learning: the reply must not wait seconds for it
      await db.memoryAuditLog.create({ data: { userId, action: "remember", summary } });
    },
  };
}
