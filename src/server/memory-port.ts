import { GeniffyError, NotFoundError } from "geniffy";
import { geniffy, shopperSpace } from "@/lib/geniffy";
import { toMemoryItem, toPageView } from "@/domain/memory-controls/model";
import type { MemoryPort } from "./memory-controls";

/** The memory service speaking in FitLoom's terms. Every call is scoped to the signed-in shopper's own space. */
export function geniffyPort(userId: string): MemoryPort {
  const mem = () => shopperSpace(userId);
  return {
    list: async ({ kind, cursor, limit }) => toPageView(await mem().memories.list({ kind, cursor, limit })),
    get: async (id) => {
      const r = await mem().memories.get(id);
      return { memory: toMemoryItem(r.memory), history: (r.history ?? []).map(toMemoryItem).filter((m): m is NonNullable<typeof m> => m !== null) };
    },
    correct: async (id, text) => { await mem().memories.correct(id, text); },
    forget: async (id) => { await mem().memories.delete(id); },
    summarise: () => mem().context("Summarise what is known about this shopper: fit and size preferences, styles, fabrics, budget and what has worked or not."),
    exportAll: () => mem().export(),
    // A shopper who was never remembered has nothing to forget: that is success, not an error.
    forgetSpace: async () => { try { await geniffy().forgetSpace(`shopper_${userId}`); } catch (e) { if (!(e instanceof NotFoundError)) throw e; } },
  };
}
export const isMemoryServiceError = (e: unknown): e is GeniffyError => e instanceof GeniffyError;
