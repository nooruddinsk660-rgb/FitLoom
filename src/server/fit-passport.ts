import type { FitProfile } from "@prisma/client";
import { db } from "@/lib/db";
import { shopperSpace } from "@/lib/geniffy";
import { recommendSize } from "@/domain/fit-engine/engine";
import type { FitInput, Outcome } from "@/domain/fit-engine/types";
import { toProductFit, type ProductRow } from "@/domain/catalogue/mappers";
import type { FitReport } from "@/domain/fit-passport/report";
import { emptyProfile, historyMemoryText, profileFit, profileMemoryText, profileToBody, sizeOrderOf, type HistoryInput, type ProfileDTO, type ProfileInput } from "@/domain/fit-passport/model";

export type MemoryStatus = "saved" | "skipped" | "failed";
const MAX_HISTORY = 100;

type Row = FitProfile;
const toDTO = (r: Row): ProfileDTO => ({
  preferredFit: (r.preferredFit as ProfileDTO["preferredFit"]) ?? null,
  styles: r.styles as ProfileDTO["styles"], fabrics: r.fabrics as ProfileDTO["fabrics"], colours: r.colours as ProfileDTO["colours"],
  categories: r.categories, brands: r.brands, dislikes: r.dislikes as ProfileDTO["dislikes"],
  budgetMin: r.budgetMinPaise == null ? null : r.budgetMinPaise / 100, budgetMax: r.budgetMaxPaise == null ? null : r.budgetMaxPaise / 100,
  heightCm: r.heightCm, chestCm: r.chestCm, shoulderCm: r.shoulderCm, waistCm: r.waistCm, sleeveCm: r.sleeveCm, hipCm: r.hipCm, inseamCm: r.inseamCm,
});

export async function getProfile(userId: string): Promise<ProfileDTO> {
  const r = await db.fitProfile.findUnique({ where: { userId } });
  return r ? toDTO(r) : emptyProfile();
}

export async function getConsent(userId: string) {
  return (await db.user.findUnique({ where: { id: userId }, select: { personalisationConsent: true } }))?.personalisationConsent ?? false;
}

export async function remember(userId: string, text: string | null, summary: string): Promise<MemoryStatus> {
  if (!text || !(await getConsent(userId))) return "skipped";
  try {
    await shopperSpace(userId).memories.add(text);
    await db.memoryAuditLog.create({ data: { userId, action: "remember", summary } });
    return "saved";
  } catch (e) { console.error("memory write failed", e); return "failed"; }
}

export async function saveProfile(userId: string, i: ProfileInput): Promise<{ profile: ProfileDTO; memory: MemoryStatus }> {
  const { budgetMin, budgetMax, ...rest } = i;
  const data = { ...rest, budgetMinPaise: budgetMin == null ? null : budgetMin * 100, budgetMaxPaise: budgetMax == null ? null : budgetMax * 100 };
  const row = await db.fitProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  const profile = toDTO(row);
  // Postgres is saved first; a Geniffy outage never loses the user's edit.
  return { profile, memory: await remember(userId, profileMemoryText(profile), "Updated Fit Passport preferences") };
}

export async function setConsent(userId: string, value: boolean) {
  await db.user.update({ where: { id: userId }, data: { personalisationConsent: value } });
  await db.memoryAuditLog.create({ data: { userId, action: value ? "consent_on" : "consent_off", summary: "" } });
}

export const listHistory = async (userId: string) =>
  (await db.fitFeedback.findMany({ where: { userId }, orderBy: { createdAt: "desc" } })).map((f) => ({
    id: f.id, brand: f.brand, size: f.size, outcome: f.outcome as Outcome, note: f.note, source: f.source, createdAt: f.createdAt.toISOString() }));
export type HistoryEntry = Awaited<ReturnType<typeof listHistory>>[number];

export async function addHistory(userId: string, h: HistoryInput) {
  if ((await db.fitFeedback.count({ where: { userId } })) >= MAX_HISTORY) throw new Response(JSON.stringify({ error: "History limit reached. Remove an entry first." }), { status: 400 });
  const row = await db.fitFeedback.create({ data: { userId, brand: h.brand, size: h.size, sizeOrder: sizeOrderOf(h.size)!, outcome: h.outcome, note: h.note } });
  const memory = await remember(userId, historyMemoryText({ ...h, outcome: h.outcome }), `Recorded fit outcome: ${h.brand} ${h.size}`);
  return { entry: { id: row.id, brand: row.brand, size: row.size, outcome: h.outcome, note: row.note, source: row.source, createdAt: row.createdAt.toISOString() }, memory };
}

/** Ownership is part of the query: a user can only delete their own rows. */
export async function deleteHistory(userId: string, id: string) {
  return (await db.fitFeedback.deleteMany({ where: { id, userId } })).count === 1;
}

/** Real data for the deterministic engine: body measurements, fit preference and purchase outcomes. */
export async function loadFitContext(userId: string): Promise<Omit<FitInput, "product">> {
  const [profile, feedback] = await Promise.all([getProfile(userId), db.fitFeedback.findMany({ where: { userId } })]);
  return { body: profileToBody(profile), preferredFit: profileFit(profile),
    history: feedback.map((f) => ({ brand: f.brand, sizeOrder: f.sizeOrder, outcome: f.outcome as Outcome })) };
}

export async function getFitForProduct(userId: string, product: ProductRow, colour?: string) {
  return recommendSize({ ...(await loadFitContext(userId)), product: toProductFit(product, colour) });
}

/** Engine result plus what it was based on, so the shopper can see how fresh the evidence is. */
export async function getFitReport(userId: string, product: ProductRow, colour?: string): Promise<FitReport> {
  const [row, feedback] = await Promise.all([db.fitProfile.findUnique({ where: { userId } }), db.fitFeedback.findMany({ where: { userId } })]);
  const profile = row ? toDTO(row) : emptyProfile();
  const body = profileToBody(profile);
  const preferredFit = profileFit(profile);
  const result = recommendSize({ body, preferredFit,
    history: feedback.map((f) => ({ brand: f.brand, sizeOrder: f.sizeOrder, outcome: f.outcome as Outcome })), product: toProductFit(product, colour) });
  return {
    result,
    basedOn: { profileUpdatedAt: row?.updatedAt.toISOString() ?? null, purchases: feedback.length,
      hasMeasurements: profile.chestCm != null || profile.shoulderCm != null },
    lens: { body, preferredFit: preferredFit ?? null },
  };
}
