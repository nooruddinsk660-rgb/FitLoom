import { z } from "zod";

export const KINDS = ["all", "pref", "plan", "detail", "people"] as const;
export type MemoryKind = (typeof KINDS)[number];
export const KIND_LABEL: Record<string, string> = { all: "Everything", pref: "Preferences", plan: "Plans", detail: "Details", people: "People" };

export interface MemoryItem { id: number; text: string; kind: string; status: string; when: string | null; quote: string | null }
export interface MemoryPageView { items: MemoryItem[]; total: number; next: number | null; counts: Record<string, number> }

const s = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
/** Tolerant on purpose: a missing field in the memory service must never break the page. */
export function toMemoryItem(raw: unknown): MemoryItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = Number(r.id), text = s(r.text);
  if (!Number.isInteger(id) || id < 0 || !text) return null;
  return { id, text, kind: s(r.kind) ?? "detail", status: s(r.status) ?? "current", when: s(r.said_at) ?? s(r.learned_at), quote: s(r.quote) };
}
export function toPageView(raw: unknown): MemoryPageView {
  const r = (raw ?? {}) as Record<string, unknown>;
  const items = (Array.isArray(r.memories) ? r.memories : []).map(toMemoryItem).filter((m): m is MemoryItem => m !== null);
  const counts = r.counts && typeof r.counts === "object" ? Object.fromEntries(Object.entries(r.counts).filter(([, v]) => typeof v === "number")) as Record<string, number> : {};
  return { items, total: typeof r.total === "number" ? r.total : items.length, next: typeof r.next === "number" ? r.next : null, counts };
}

export const parseMemoryId = (v: string) => (/^\d{1,12}$/.test(v) ? Number(v) : null);
export const CorrectInput = z.object({ text: z.string().trim().min(1, "Write what is right.").max(2000, "Keep it under 2,000 characters.") });
export const ListQuery = z.object({ kind: z.enum(KINDS).default("all"), cursor: z.coerce.number().int().min(0).default(0) });

export const FORGET_PHRASE = "FORGET MY MEMORY";
export const ERASE_PHRASE = "ERASE MY DATA";
/** Case and spacing do not matter, but the words must be typed. */
export const isConfirmed = (input: unknown, phrase: string) => typeof input === "string" && input.trim().replace(/\s+/g, " ").toUpperCase() === phrase;
export const ConfirmInput = z.object({ confirm: z.string().max(60) });

export type AuditAction = "remember" | "correct" | "forget" | "forget_all" | "export" | "erase_data" | "consent_on" | "consent_off";
const AUDIT: Record<AuditAction, { label: string; why: string }> = {
  remember: { label: "Saved to memory", why: "Added from a chat, your Fit Passport or order feedback so recommendations can use it." },
  correct: { label: "Memory corrected", why: "You replaced a memory with what is right. The old one is kept, marked wrong and never used." },
  forget: { label: "Memory removed", why: "You asked for it to be forgotten." },
  forget_all: { label: "Memory erased", why: "You erased your whole shopping memory." },
  export: { label: "Data downloaded", why: "You downloaded a copy of your data." },
  erase_data: { label: "FitLoom data erased", why: "You erased your Fit Passport, history, wishlist, bag and memory. Orders are kept for accounting." },
  consent_on: { label: "Memory turned on", why: "You allowed FitLoom to remember and recall your preferences." },
  consent_off: { label: "Memory turned off", why: "You stopped FitLoom from remembering or recalling anything new." },
};
export function describeAudit(row: { action: string; summary: string; createdAt: Date | string }) {
  const known = AUDIT[row.action as AuditAction];
  return { label: known?.label ?? row.action, why: known?.why ?? "", detail: row.summary, at: new Date(row.createdAt).toISOString() };
}
export const formatWhen = (iso: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
