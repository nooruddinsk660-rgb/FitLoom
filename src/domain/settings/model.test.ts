import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, resolveSettings, serialiseSetting, SettingsInput, shippingConfigFrom } from "./model";

describe("resolveSettings", () => {
  it("falls back to safe defaults", () => {
    const r = resolveSettings({});
    expect(r.values).toEqual(DEFAULT_SETTINGS);
    expect(Object.values(r.sources).every((s) => s === "default")).toBe(true);
  });
  it("reads the environment so existing deployments keep working", () => {
    const r = resolveSettings({}, { SHIPPING_FLAT_PAISE: "4900", FREE_SHIPPING_ABOVE_PAISE: "99900", REVIEW_MODERATION: "manual" });
    expect(r.values).toMatchObject({ shippingFlatPaise: 4900, freeShippingAbovePaise: 99900, reviewModeration: "manual" });
    expect(r.sources).toMatchObject({ shippingFlatPaise: "env", freeShippingAbovePaise: "env", reviewModeration: "env", lowStockThreshold: "default" });
  });
  it("lets a saved value beat the environment, including an explicit 'no free shipping'", () => {
    const r = resolveSettings({ shippingFlatPaise: serialiseSetting(6900), freeShippingAbovePaise: serialiseSetting(null) },
      { SHIPPING_FLAT_PAISE: "4900", FREE_SHIPPING_ABOVE_PAISE: "99900" });
    expect(r.values).toMatchObject({ shippingFlatPaise: 6900, freeShippingAbovePaise: null });
    expect(r.sources).toMatchObject({ shippingFlatPaise: "saved", freeShippingAbovePaise: "saved" });
  });
  it("ignores corrupt or out-of-range saved values instead of trusting them", () => {
    const r = resolveSettings({ shippingFlatPaise: "not json", lowStockThreshold: serialiseSetting(-4), reviewModeration: serialiseSetting("yolo") }, { SHIPPING_FLAT_PAISE: "100" });
    expect(r.values).toMatchObject({ shippingFlatPaise: 100, lowStockThreshold: 3, reviewModeration: "auto" });
    expect(r.sources).toMatchObject({ shippingFlatPaise: "env", lowStockThreshold: "default", reviewModeration: "default" });
  });
  it("ignores nonsense in the environment", () => expect(resolveSettings({}, { SHIPPING_FLAT_PAISE: "-5", REVIEW_MODERATION: "x" }).values).toEqual(DEFAULT_SETTINGS));
});

describe("shippingConfigFrom", () => it("maps to the checkout shape", () => expect(shippingConfigFrom({ shippingFlatPaise: 4900, freeShippingAbovePaise: 99900 })).toEqual({ flatPaise: 4900, freeAbovePaise: 99900 })));

describe("SettingsInput", () => {
  const ok = { shippingFlatPaise: 4900, freeShippingAbovePaise: 99900, lowStockThreshold: 5, reviewModeration: "manual" };
  it("accepts good input and treats a blank threshold as no free shipping", () => {
    expect(SettingsInput.parse(ok)).toEqual(ok);
    expect(SettingsInput.parse({ ...ok, freeShippingAbovePaise: "" }).freeShippingAbovePaise).toBeNull();
  });
  const bad = (o: object) => { const r = SettingsInput.safeParse({ ...ok, ...o }); return r.success ? "ok" : r.error.issues[0].message; };
  it("rejects bad input with plain messages", () => {
    expect(bad({ shippingFlatPaise: -1 })).toContain("negative");
    expect(bad({ shippingFlatPaise: 2_000_000 })).toContain("too high");
    expect(bad({ shippingFlatPaise: 10.5 })).toContain("whole paise");
    expect(bad({ freeShippingAbovePaise: 0 })).toContain("1 paise");
    expect(bad({ lowStockThreshold: 5000 })).not.toBe("ok");
    expect(bad({ reviewModeration: "never" })).toContain("automatic or manual");
  });
});
