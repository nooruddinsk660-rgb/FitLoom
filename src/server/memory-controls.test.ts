import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildExport, exportFilename } from "@/domain/memory-controls/export";
import { CorrectInput, ERASE_PHRASE, FORGET_PHRASE, ListQuery, describeAudit, isConfirmed, parseMemoryId, toMemoryItem, toPageView } from "@/domain/memory-controls/model";
import { correctMemory, eraseData, exportData, forgetAllMemory, forgetMemory, getOverview, type AuditRow, type ControlsDeps, type ControlsStore, type MemoryPort } from "./memory-controls";

const NOW = new Date("2026-12-12T08:00:00Z");
const mem = (id: number, text = `m${id}`) => ({ id, text, kind: "pref", status: "current", when: null, quote: null });

let calls: string[], audit: AuditRow[], consent: boolean, port: MemoryPort, store: ControlsStore, d: ControlsDeps;
beforeEach(() => {
  calls = []; audit = [{ action: "remember", summary: "my private chat words", createdAt: NOW }]; consent = true;
  port = {
    list: vi.fn().mockResolvedValue({ items: [mem(1), mem(2)], total: 2, next: null, counts: { pref: 2 } }),
    get: vi.fn().mockResolvedValue({ memory: { ...mem(1), quote: "I like linen" }, history: [] }),
    correct: vi.fn(async () => { calls.push("port.correct"); }), forget: vi.fn(async () => { calls.push("port.forget"); }),
    summarise: vi.fn().mockResolvedValue("Prefers linen."), exportAll: vi.fn().mockResolvedValue({ memories: [{ id: 1 }] }),
    forgetSpace: vi.fn(async () => { calls.push("port.forgetSpace"); }),
  };
  store = {
    getConsent: async () => consent, listAudit: async () => audit,
    addAudit: vi.fn(async (_u, action, summary) => { calls.push(`audit:${action}`); audit.push({ action, summary, createdAt: NOW }); }),
    clearAudit: vi.fn(async () => { calls.push("audit.clear"); audit = []; }),
    eraseUserData: vi.fn(async () => { calls.push("db.erase"); }),
    loadExport: async () => ({ user: { id: "u1", email: "a@b.in", name: "Asha", createdAt: NOW, personalisationConsent: true }, fitProfile: { preferredFit: "regular" }, fitFeedback: [{ brand: "Tantu" }],
      wishlist: [{ productName: "Oxford", slug: "oxford", savedAt: NOW }], activity: audit,
      orders: [{ id: "o1", status: "PAID", createdAt: NOW, subtotalPaise: 100, taxPaise: 5, shippingPaise: 0, totalPaise: 100, shippingAddress: { city: "Kolkata" }, items: [{ productName: "Oxford", brand: "Tantu", size: "M", colour: "White", qty: 1, unitPricePaise: 100 }] }] }),
  };
  d = { port: () => port, store, now: () => NOW };
});
const status = (e: unknown) => (e as Response).status;

describe("model helpers", () => {
  it("normalises memories tolerantly", () => {
    expect(toMemoryItem({ id: 5, text: "Likes linen", kind: "pref", status: "current", said_at: "2026-12-01" })).toEqual({ id: 5, text: "Likes linen", kind: "pref", status: "current", when: "2026-12-01", quote: null });
    expect(toMemoryItem({ id: "7", text: "x" })).toMatchObject({ id: 7, kind: "detail", status: "current" });
    for (const bad of [null, "x", {}, { id: 1 }, { id: -1, text: "x" }, { id: 1.5, text: "x" }, { id: 1, text: "  " }]) expect(toMemoryItem(bad)).toBeNull();
  });
  it("normalises a page and survives a malformed one", () => {
    expect(toPageView({ memories: [{ id: 1, text: "a" }, { nope: true }], total: 9, next: 50, counts: { pref: 3, bad: "x" } })).toEqual({ items: [mem(1, "a")].map((m) => ({ ...m, kind: "detail" })), total: 9, next: 50, counts: { pref: 3 } });
    expect(toPageView(undefined)).toEqual({ items: [], total: 0, next: null, counts: {} });
  });
  it("accepts only whole-number memory ids", () => { expect(parseMemoryId("42")).toBe(42); for (const b of ["-1", "4.2", "abc", "1; DROP", "", "9".repeat(13)]) expect(parseMemoryId(b)).toBeNull(); });
  it("validates corrections and list queries", () => {
    expect(() => CorrectInput.parse({ text: "   " })).toThrow(); expect(() => CorrectInput.parse({ text: "x".repeat(2001) })).toThrow();
    expect(CorrectInput.parse({ text: "  Prefers cotton " }).text).toBe("Prefers cotton");
    expect(ListQuery.parse({})).toEqual({ kind: "all", cursor: 0 }); expect(() => ListQuery.parse({ kind: "secrets" })).toThrow();
  });
  it("confirmation needs the typed phrase, ignoring case and spacing", () => {
    expect(isConfirmed("  erase   my data ", ERASE_PHRASE)).toBe(true); expect(isConfirmed("erase", ERASE_PHRASE)).toBe(false); expect(isConfirmed(undefined, FORGET_PHRASE)).toBe(false); expect(isConfirmed(ERASE_PHRASE, FORGET_PHRASE)).toBe(false);
  });
  it("describes activity in plain language with a reason", () => {
    expect(describeAudit({ action: "forget", summary: "Memory 3 removed", createdAt: NOW })).toMatchObject({ label: "Memory removed", detail: "Memory 3 removed" });
    expect(describeAudit({ action: "mystery", summary: "", createdAt: NOW }).label).toBe("mystery");
  });
});

describe("export", () => {
  const input = { user: { id: "u1", email: "a@b.in", name: null, createdAt: NOW, personalisationConsent: false }, fitProfile: null, fitFeedback: [], wishlist: [], orders: [], activity: [], memory: null, memoryError: "down", now: NOW };
  it("is versioned, dated and says when memory was unavailable", () => {
    const e = buildExport(input);
    expect(e.schema).toBe("fitloom.export.v1"); expect(e.shoppingMemory).toEqual({ available: false, data: null, error: "down" }); expect(exportFilename(NOW)).toBe("fitloom-data-2026-12-12.json");
  });
  it("only ever contains allow-listed account fields (no password hash, no internals)", () => {
    const e = buildExport({ ...input, user: { ...input.user, passwordHash: "scrypt$x", role: "ADMIN" } as any });
    expect(JSON.stringify(e)).not.toMatch(/passwordHash|scrypt|role|ADMIN/); expect(Object.keys(e.account).sort()).toEqual(["createdAt", "email", "id", "name", "personalisationConsent"]);
  });
});

describe("overview", () => {
  it("returns consent, memories and activity", async () => {
    const o = await getOverview(d, "u1"); expect(o.consent).toBe(true); expect(o.memory?.items).toHaveLength(2); expect(o.activity).toHaveLength(1);
  });
  it("still works when the memory service is down", async () => {
    port.list = vi.fn().mockRejectedValue(new Error("down"));
    const o = await getOverview(d, "u1"); expect(o.memory).toBeNull(); expect(o.consent).toBe(true); expect(o.activity).toHaveLength(1);
  });
});

describe("correct and forget one memory", () => {
  it("corrects then logs, without putting the new text in the log", async () => {
    await correctMemory(d, "u1", 7, { text: "I prefer cotton" });
    expect(port.correct).toHaveBeenCalledWith(7, "I prefer cotton"); expect(calls).toEqual(["port.correct", "audit:correct"]); expect(JSON.stringify(audit)).not.toContain("I prefer cotton");
  });
  it("rejects empty corrections before calling the service", async () => {
    await expect(correctMemory(d, "u1", 7, { text: " " })).rejects.toThrow(); expect(port.correct).not.toHaveBeenCalled();
  });
  it("does not log a removal that failed", async () => {
    port.forget = vi.fn().mockRejectedValue(new Error("down"));
    await expect(forgetMemory(d, "u1", 3)).rejects.toThrow(); expect(store.addAudit).not.toHaveBeenCalled();
  });
  it("removes then logs", async () => { await forgetMemory(d, "u1", 3); expect(calls).toEqual(["port.forget", "audit:forget"]); });
});

describe("forget all memory", () => {
  it("refuses without the typed phrase and touches nothing", async () => {
    expect(status(await forgetAllMemory(d, "u1", "yes").catch((e) => e))).toBe(400); expect(calls).toEqual([]);
  });
  it("erases the space, clears the old activity (it held their words) and leaves one record", async () => {
    await forgetAllMemory(d, "u1", "forget my memory");
    expect(calls).toEqual(["port.forgetSpace", "audit.clear", "audit:forget_all"]); expect(audit).toHaveLength(1); expect(audit[0].action).toBe("forget_all");
  });
  it("keeps the activity log if the memory service fails", async () => {
    port.forgetSpace = vi.fn().mockRejectedValue(new Error("down"));
    await expect(forgetAllMemory(d, "u1", FORGET_PHRASE)).rejects.toThrow(); expect(store.clearAudit).not.toHaveBeenCalled();
  });
});

describe("erase all data", () => {
  it("refuses without the typed phrase", async () => { expect(status(await eraseData(d, "u1", FORGET_PHRASE).catch((e) => e))).toBe(400); expect(calls).toEqual([]); });
  it("erases memory first, then the database, then records it", async () => {
    await eraseData(d, "u1", ERASE_PHRASE); expect(calls).toEqual(["port.forgetSpace", "db.erase", "audit:erase_data"]);
  });
  it("changes nothing in the database if the memory service fails", async () => {
    port.forgetSpace = vi.fn().mockRejectedValue(new Error("down"));
    expect(status(await eraseData(d, "u1", ERASE_PHRASE).catch((e) => e))).toBe(502); expect(store.eraseUserData).not.toHaveBeenCalled();
  });
});

describe("exportData", () => {
  it("bundles database records with the memory export and logs the download", async () => {
    const { filename, body } = await exportData(d, "u1");
    expect(filename).toBe("fitloom-data-2026-12-12.json"); expect(body.shoppingMemory.available).toBe(true); expect(body.orders[0].items[0].productName).toBe("Oxford"); expect(calls).toContain("audit:export");
  });
  it("still exports when the memory service is down, and says so", async () => {
    port.exportAll = vi.fn().mockRejectedValue(new Error("down"));
    const { body } = await exportData(d, "u1"); expect(body.shoppingMemory).toMatchObject({ available: false }); expect(body.shoppingMemory.error).toMatch(/unavailable/); expect(body.account.email).toBe("a@b.in");
  });
});
