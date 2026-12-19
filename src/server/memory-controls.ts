import { buildExport, exportFilename, type ExportInput } from "@/domain/memory-controls/export";
import { CorrectInput, ERASE_PHRASE, FORGET_PHRASE, isConfirmed, type AuditAction, type MemoryItem, type MemoryKind, type MemoryPageView } from "@/domain/memory-controls/model";
import { jsonError } from "./http";

export interface MemoryPort {
  list(o: { kind: MemoryKind; cursor: number; limit: number }): Promise<MemoryPageView>;
  get(id: number): Promise<{ memory: MemoryItem | null; history: MemoryItem[] }>;
  correct(id: number, text: string): Promise<void>;
  forget(id: number): Promise<void>;
  summarise(): Promise<string>;
  exportAll(): Promise<unknown>;
  forgetSpace(): Promise<void>;
}
export interface AuditRow { action: string; summary: string; createdAt: Date }
export interface ControlsStore {
  getConsent(userId: string): Promise<boolean>;
  listAudit(userId: string, limit: number): Promise<AuditRow[]>;
  addAudit(userId: string, action: AuditAction, summary: string): Promise<void>;
  clearAudit(userId: string): Promise<void>;
  /** Deletes Fit Passport, fit feedback, wishlist, bag, activity log and switches memory off. Orders are kept. */
  eraseUserData(userId: string): Promise<void>;
  loadExport(userId: string): Promise<Omit<ExportInput, "memory" | "memoryError" | "now">>;
}
export interface ControlsDeps { port(userId: string): MemoryPort; store: ControlsStore; now(): Date }
export const PAGE_SIZE = 25;

/** The page still loads when the memory service is down: the rest of the privacy controls keep working. */
export async function getOverview(d: ControlsDeps, userId: string, kind: MemoryKind = "all") {
  const [consent, activity, page] = await Promise.all([
    d.store.getConsent(userId), d.store.listAudit(userId, 30),
    d.port(userId).list({ kind, cursor: 0, limit: PAGE_SIZE }).then((p) => ({ ok: true as const, p }), (e) => { console.error("memory list failed", e); return { ok: false as const }; }),
  ]);
  return { consent, activity, memory: page.ok ? page.p : null };
}

export const listMemories = (d: ControlsDeps, userId: string, kind: MemoryKind, cursor: number) => d.port(userId).list({ kind, cursor, limit: PAGE_SIZE });
export const getMemoryDetail = (d: ControlsDeps, userId: string, id: number) => d.port(userId).get(id);
export const summarise = (d: ControlsDeps, userId: string) => d.port(userId).summarise();

export async function correctMemory(d: ControlsDeps, userId: string, id: number, input: unknown) {
  const { text } = CorrectInput.parse(input);
  await d.port(userId).correct(id, text);
  await d.store.addAudit(userId, "correct", `Memory ${id} corrected`);
}
export async function forgetMemory(d: ControlsDeps, userId: string, id: number) {
  await d.port(userId).forget(id);
  await d.store.addAudit(userId, "forget", `Memory ${id} removed`);
}

/** Erase everything remembered for this shopper. The old activity log held their words, so it goes too; one line records the erase. */
export async function forgetAllMemory(d: ControlsDeps, userId: string, confirm: unknown) {
  if (!isConfirmed(confirm, FORGET_PHRASE)) throw jsonError(400, `Type ${FORGET_PHRASE} to confirm.`);
  await d.port(userId).forgetSpace();
  await d.store.clearAudit(userId);
  await d.store.addAudit(userId, "forget_all", "");
}

/**
 * Erase every FitLoom record except orders (kept for tax and accounting). The memory service goes first: if it fails nothing
 * else is touched, so the shopper is never left with data in one place that they believe is gone.
 */
export async function eraseData(d: ControlsDeps, userId: string, confirm: unknown) {
  if (!isConfirmed(confirm, ERASE_PHRASE)) throw jsonError(400, `Type ${ERASE_PHRASE} to confirm.`);
  try { await d.port(userId).forgetSpace(); }
  catch (e) { console.error("erase: memory service failed", e); throw jsonError(502, "We could not erase your shopping memory, so nothing was changed. Please try again."); }
  await d.store.eraseUserData(userId);
  await d.store.addAudit(userId, "erase_data", "");
}

export async function exportData(d: ControlsDeps, userId: string) {
  const base = await d.store.loadExport(userId);
  let memory: unknown | null = null, memoryError: string | null = null;
  try { memory = await d.port(userId).exportAll(); } catch (e) { console.error("export: memory failed", e); memoryError = "Your shopping memory was unavailable when this file was made."; }
  const now = d.now();
  await d.store.addAudit(userId, "export", "");
  return { filename: exportFilename(now), body: buildExport({ ...base, memory, memoryError, now }) };
}
