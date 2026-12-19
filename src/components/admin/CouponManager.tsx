"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import type { AdminCoupon } from "@/server/admin-coupons";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

interface Form { code: string; kind: "PERCENT" | "FLAT"; value: string; maxRupees: string; minRupees: string; startsAt: string; endsAt: string; usageLimit: string; perUserLimit: string; active: boolean }
const blank = (): Form => ({ code: "", kind: "PERCENT", value: "", maxRupees: "", minRupees: "", startsAt: "", endsAt: "", usageLimit: "", perUserLimit: "1", active: true });

const rupeeText = (paise: number | null) => (paise == null ? "" : String(paise / 100));
const p2 = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const fromCoupon = (c: AdminCoupon): Form => ({ code: c.code, kind: c.kind, value: c.kind === "PERCENT" ? String(c.value) : rupeeText(c.value), maxRupees: rupeeText(c.maxDiscountPaise),
  minRupees: c.minSubtotalPaise ? rupeeText(c.minSubtotalPaise) : "", startsAt: toLocalInput(c.startsAt), endsAt: toLocalInput(c.endsAt),
  usageLimit: c.usageLimit == null ? "" : String(c.usageLimit), perUserLimit: c.perUserLimit == null ? "" : String(c.perUserLimit), active: c.active });

/** Rupees typed by a person become whole paise. Blank is "none"; anything else that is not a number is reported, never guessed. */
const paise = (s: string): number | null | "bad" => { if (s.trim() === "") return null; const n = Number(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : "bad"; };
function toBody(f: Form): { body: Record<string, unknown> } | { error: string } {
  const value = f.kind === "PERCENT" ? Number(f.value) : paise(f.value);
  const max = paise(f.maxRupees), min = paise(f.minRupees);
  if (value === "bad" || (f.kind === "PERCENT" && !Number.isFinite(value)) || value === null) return { error: "Enter the discount amount." };
  if (max === "bad" || min === "bad") return { error: "Enter amounts in rupees, for example 500 or 1999.50." };
  const iso = (s: string) => (s ? new Date(s).toISOString() : "");
  try {
    return { body: { code: f.code, kind: f.kind, value, maxDiscountPaise: f.kind === "PERCENT" ? max ?? "" : "", minSubtotalPaise: min ?? 0,
      startsAt: iso(f.startsAt), endsAt: iso(f.endsAt), usageLimit: f.usageLimit, perUserLimit: f.perUserLimit, active: f.active } };
  } catch { return { error: "Enter valid dates." }; }
}

const fmt = (iso: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
const STATUS: Record<AdminCoupon["status"], [string, string]> = { active: ["Active", "text-ok"], paused: ["Paused", "text-muted"], scheduled: ["Scheduled", "text-warn"], expired: ["Expired", "text-muted"], exhausted: ["Fully claimed", "text-warn"] };
const field = "mt-1 h-10 w-full border border-line bg-paper px-2 outline-none focus:border-ink disabled:opacity-60";
const lab = "block text-sm";

export function CouponManager({ coupons }: { coupons: AdminCoupon[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState<Form>(blank());
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const current = editing && editing !== "new" ? coupons.find((c) => c.id === editing) : undefined;
  const locked = !!current?.locked;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function send(url: string, method: string, body?: unknown, okText = "Saved.") {
    setMsg(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, ...(body !== undefined && { body: JSON.stringify(body) }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save the coupon." }); return false; }
      setMsg({ ok: true, text: okText }); router.refresh(); return true;
    } catch { setMsg({ ok: false, text: "Network error. Nothing was saved." }); return false; }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const built = toBody(f);
    if ("error" in built) { setMsg({ ok: false, text: built.error }); return; }
    setBusy("form");
    const ok = editing === "new" ? await send("/api/admin/coupons", "POST", built.body, "Coupon created.") : await send(`/api/admin/coupons/${editing}`, "PUT", built.body, "Coupon updated.");
    setBusy(null);
    if (ok) { setEditing(null); setF(blank()); }
  }
  async function toggle(c: AdminCoupon) {
    const built = toBody({ ...fromCoupon(c), active: !c.active });
    if ("error" in built) { setMsg({ ok: false, text: built.error }); return; }
    setBusy(c.id); await send(`/api/admin/coupons/${c.id}`, "PUT", built.body, c.active ? `${c.code} paused.` : `${c.code} is live again.`); setBusy(null);
  }
  async function remove(c: AdminCoupon) { setBusy(c.id); setConfirmId(null); await send(`/api/admin/coupons/${c.id}`, "DELETE", undefined, `${c.code} deleted.`); setBusy(null); }

  return (
    <div className="mt-6 space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        {!editing && <Button type="button" onClick={() => { setF(blank()); setMsg(null); setEditing("new"); }}>New coupon</Button>}
        <p role={msg?.ok === false ? "alert" : "status"} className={`text-sm ${msg?.ok ? "text-ok" : "text-danger"}`}>{msg?.text}</p>
      </div>

      {editing && (
        <form onSubmit={submit} className="space-y-5 border border-ink bg-paper p-5" aria-label={editing === "new" ? "New coupon" : `Edit ${current?.code}`}>
          <h2 className="font-serif text-2xl">{editing === "new" ? "New coupon" : `Edit ${current?.code}`}</h2>
          {locked && <p className="text-sm text-muted">This coupon has been used, so its code and discount are fixed. You can still change limits, dates and whether it is live.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={lab}>Code<input required value={f.code} disabled={locked} onChange={(e) => set("code", e.target.value.toUpperCase())} maxLength={24} autoComplete="off" spellCheck={false} className={`${field} uppercase`} /></label>
            <label className={lab}>Type
              <select value={f.kind} disabled={locked} onChange={(e) => set("kind", e.target.value as Form["kind"])} className={field}>
                <option value="PERCENT">Percent off</option><option value="FLAT">Flat amount off</option>
              </select></label>
            <label className={lab}>{f.kind === "PERCENT" ? "Percent off (1 to 100)" : "Amount off (₹)"}<input required inputMode="decimal" value={f.value} disabled={locked} onChange={(e) => set("value", e.target.value)} className={field} /></label>
            {f.kind === "PERCENT" && <label className={lab}>Maximum discount (₹, optional)<input inputMode="decimal" value={f.maxRupees} disabled={locked} onChange={(e) => set("maxRupees", e.target.value)} className={field} /></label>}
            <label className={lab}>Minimum bag value (₹, optional)<input inputMode="decimal" value={f.minRupees} onChange={(e) => set("minRupees", e.target.value)} className={field} /></label>
            <label className={lab}>Starts (optional)<input type="datetime-local" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={field} /></label>
            <label className={lab}>Ends (optional)<input type="datetime-local" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={field} /></label>
            <label className={lab}>Total uses (blank = unlimited)<input inputMode="numeric" value={f.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={field} /></label>
            <label className={lab}>Uses per shopper (blank = unlimited)<input inputMode="numeric" value={f.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className={field} /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Live (shoppers can use it)</label>
          <div className="flex gap-3">
            <Button type="submit" disabled={busy === "form"}>{busy === "form" ? "Saving" : editing === "new" ? "Create coupon" : "Save changes"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setEditing(null); setMsg(null); }}>Cancel</Button>
          </div>
        </form>
      )}

      {coupons.length === 0 ? <p className="text-sm text-muted">No coupons yet. Create one to offer shoppers a discount code.</p> : (
        <ScrollRegion label="Coupons">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Coupons</caption>
            <thead><tr className="border-b border-ink text-xs uppercase tracking-wide text-muted"><th scope="col" className="py-2 pr-4">Code</th><th scope="col" className="pr-4">Offer</th><th scope="col" className="pr-4">Status</th><th scope="col" className="pr-4">Used</th><th scope="col" className="pr-4">Window</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-line">
              {coupons.map((c) => (
                <tr key={c.id} aria-busy={busy === c.id}>
                  <th scope="row" className="py-3 pr-4 font-medium">{c.code}</th>
                  <td className="pr-4">{c.summary}</td>
                  <td className={`pr-4 ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</td>
                  <td className="pr-4">{c.used}{c.usageLimit != null ? ` of ${c.usageLimit}` : ""}{c.perUserLimit != null && <span className="block text-xs text-muted">{c.perUserLimit} per shopper</span>}</td>
                  <td className="pr-4 text-xs text-muted">{c.startsAt ? `From ${fmt(c.startsAt)}` : "No start"}<br />{c.endsAt ? `Until ${fmt(c.endsAt)}` : "No end"}</td>
                  <td className="whitespace-nowrap py-2 text-right">
                    <button type="button" onClick={() => { setF(fromCoupon(c)); setMsg(null); setEditing(c.id); }} className="mr-3 underline underline-offset-4">Edit</button>
                    <button type="button" onClick={() => toggle(c)} disabled={busy === c.id} className="mr-3 underline underline-offset-4 disabled:opacity-50">{c.active ? "Pause" : "Resume"}</button>
                    {c.locked ? null : confirmId === c.id
                      ? <><button type="button" onClick={() => remove(c)} className="mr-2 font-medium text-danger underline underline-offset-4">Confirm delete</button><button type="button" onClick={() => setConfirmId(null)} className="underline underline-offset-4">Keep</button></>
                      : <button type="button" onClick={() => setConfirmId(c.id)} className="underline underline-offset-4">Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </div>
  );
}
