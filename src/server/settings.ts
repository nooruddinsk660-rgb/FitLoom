import { db } from "@/lib/db";
import { resolveSettings, serialiseSetting, shippingConfigFrom, SETTING_KEYS, type ResolvedSettings, type Settings, type SettingKey } from "@/domain/settings/model";

const TTL_MS = 5_000;
const g = globalThis as unknown as { __fitloomSettings?: { at: number; v: ResolvedSettings } };

/** Saved admin settings over environment over defaults. Cached for a few seconds; a database failure never takes the store down. */
export async function getSettings(): Promise<ResolvedSettings> {
  const hit = g.__fitloomSettings;
  if (hit && Date.now() - hit.at < TTL_MS) return hit.v;
  const stored: Partial<Record<SettingKey, string>> = {};
  try { for (const r of await db.setting.findMany()) if ((SETTING_KEYS as string[]).includes(r.key)) stored[r.key as SettingKey] = r.value; }
  catch (e) { console.error("settings read failed; using environment and defaults", e); }
  const v = resolveSettings(stored, process.env);
  g.__fitloomSettings = { at: Date.now(), v };
  return v;
}

/** Only keys that changed (or were already saved) are written, so an untouched setting keeps following the environment. Returns what changed. */
export async function saveSettings(input: Settings): Promise<SettingKey[]> {
  g.__fitloomSettings = undefined;
  const cur = await getSettings();
  const keys = SETTING_KEYS.filter((k) => cur.sources[k] === "saved" || serialiseSetting(input[k]) !== serialiseSetting(cur.values[k]));
  await db.$transaction(keys.map((key) => db.setting.upsert({ where: { key }, create: { key, value: serialiseSetting(input[key]) }, update: { value: serialiseSetting(input[key]) } })));
  g.__fitloomSettings = undefined;
  return SETTING_KEYS.filter((k) => serialiseSetting(input[k]) !== serialiseSetting(cur.values[k]));
}

export const getShippingConfig = async () => shippingConfigFrom((await getSettings()).values);
export const getLowStockThreshold = async () => (await getSettings()).values.lowStockThreshold;
