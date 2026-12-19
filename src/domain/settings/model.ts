import { z } from "zod";
import type { ShippingConfig } from "@/domain/checkout/totals";

export interface Settings { shippingFlatPaise: number; freeShippingAbovePaise: number | null; lowStockThreshold: number; reviewModeration: "auto" | "manual" }
export type SettingKey = keyof Settings;
export const SETTING_KEYS: SettingKey[] = ["shippingFlatPaise", "freeShippingAbovePaise", "lowStockThreshold", "reviewModeration"];
export type SettingSource = "saved" | "env" | "default";
export interface ResolvedSettings { values: Settings; sources: Record<SettingKey, SettingSource> }

export const DEFAULT_SETTINGS: Settings = { shippingFlatPaise: 0, freeShippingAbovePaise: null, lowStockThreshold: 3, reviewModeration: "auto" };

const intBetween = (min: number, max: number) => z.number().int().min(min).max(max);
const SCHEMAS: { [K in SettingKey]: z.ZodType<Settings[K]> } = {
  shippingFlatPaise: intBetween(0, 1_000_000),
  freeShippingAbovePaise: intBetween(1, 100_000_000).nullable(),
  lowStockThreshold: intBetween(0, 1000),
  reviewModeration: z.enum(["auto", "manual"]),
};

const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v);
export const SettingsInput = z.object({
  shippingFlatPaise: z.coerce.number({ invalid_type_error: "Enter the shipping fee." }).int("Use whole paise.").min(0, "Shipping can't be negative.").max(1_000_000, "That shipping fee looks too high."),
  freeShippingAbovePaise: z.preprocess(blankToNull, z.coerce.number().int("Use whole paise.").min(1, "Use 1 paise or more, or leave blank for no free shipping.").max(100_000_000).nullable()),
  lowStockThreshold: z.coerce.number({ invalid_type_error: "Enter a number." }).int("Use a whole number.").min(0).max(1000),
  reviewModeration: z.enum(["auto", "manual"], { errorMap: () => ({ message: "Choose automatic or manual." }) }),
});

export const serialiseSetting = (v: unknown) => JSON.stringify(v);
function parseStored<K extends SettingKey>(key: K, raw: string | undefined): { ok: true; value: Settings[K] } | { ok: false } {
  if (raw === undefined) return { ok: false };
  try { const r = SCHEMAS[key].safeParse(JSON.parse(raw)); return r.success ? { ok: true, value: r.data as Settings[K] } : { ok: false }; } catch { return { ok: false }; }
}

const envInt = (v: string | undefined) => { const n = Number(v); return v && Number.isInteger(n) && n >= 0 ? n : undefined; };

/** Saved value wins, then the environment (so existing deployments keep working), then the default. A corrupt saved value is ignored, never trusted. */
export function resolveSettings(stored: Partial<Record<SettingKey, string>>, env: Record<string, string | undefined> = {}): ResolvedSettings {
  const envValues: Partial<Settings> = {
    shippingFlatPaise: envInt(env.SHIPPING_FLAT_PAISE),
    freeShippingAbovePaise: (() => { const n = envInt(env.FREE_SHIPPING_ABOVE_PAISE); return n && n > 0 ? n : undefined; })(),
    reviewModeration: env.REVIEW_MODERATION === "manual" ? "manual" : env.REVIEW_MODERATION === "auto" ? "auto" : undefined,
  };
  const values = { ...DEFAULT_SETTINGS } as Record<SettingKey, unknown>;
  const sources = {} as Record<SettingKey, SettingSource>;
  for (const k of SETTING_KEYS) {
    const saved = parseStored(k, stored[k]);
    if (saved.ok) { values[k] = saved.value; sources[k] = "saved"; }
    else if (envValues[k] !== undefined) { values[k] = envValues[k]; sources[k] = "env"; }
    else sources[k] = "default";
  }
  return { values: values as unknown as Settings, sources };
}

export const shippingConfigFrom = (s: Pick<Settings, "shippingFlatPaise" | "freeShippingAbovePaise">): ShippingConfig =>
  ({ flatPaise: s.shippingFlatPaise, freeAbovePaise: s.freeShippingAbovePaise });
