"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import type { ResolvedSettings, SettingKey } from "@/domain/settings/model";

const SOURCE: Record<string, string> = { saved: "Saved here", env: "From the server environment", default: "Default" };
const field = "mt-1 h-10 w-full border border-line bg-paper px-2 outline-none focus:border-ink";
const rupees = (p: number | null) => (p == null ? "" : String(p / 100));
const toPaise = (s: string): number | "" | "bad" => { if (s.trim() === "") return ""; const n = Number(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : "bad"; };

export function SettingsForm({ initial }: { initial: ResolvedSettings }) {
  const router = useRouter();
  const { values, sources } = initial;
  const [ship, setShip] = useState(rupees(values.shippingFlatPaise));
  const [free, setFree] = useState(rupees(values.freeShippingAbovePaise));
  const [low, setLow] = useState(String(values.lowStockThreshold));
  const [mod, setMod] = useState<string>(values.reviewModeration);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const note = (k: SettingKey) => <span className="mt-1 block text-xs text-muted">{SOURCE[sources[k]]}</span>;

  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    const s = toPaise(ship), fr = toPaise(free);
    if (s === "bad" || s === "" || fr === "bad") { setMsg({ ok: false, text: "Enter amounts in rupees, for example 49 or 999." }); return; }
    setPending(true);
    try {
      const res = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shippingFlatPaise: s, freeShippingAbovePaise: fr, lowStockThreshold: low, reviewModeration: mod }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save settings." }); return; }
      setMsg({ ok: true, text: "Saved. New orders use these settings straight away." }); router.refresh();
    } catch { setMsg({ ok: false, text: "Network error. Nothing was saved." }); } finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-xl space-y-8">
      <fieldset className="space-y-4">
        <legend className="mb-1 font-serif text-2xl">Shipping</legend>
        <label className="block text-sm">Flat shipping fee (₹)<input required inputMode="decimal" value={ship} onChange={(e) => setShip(e.target.value)} className={field} />{note("shippingFlatPaise")}</label>
        <label className="block text-sm">Free shipping above (₹, blank for never)<input inputMode="decimal" value={free} onChange={(e) => setFree(e.target.value)} className={field} />{note("freeShippingAbovePaise")}</label>
        <p className="text-xs text-muted">Free shipping is judged on the amount paid for the items, after any coupon. Prices already include tax.</p>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-1 font-serif text-2xl">Stock</legend>
        <label className="block text-sm">Low-stock warning at or below<input required inputMode="numeric" value={low} onChange={(e) => setLow(e.target.value)} className={field} />{note("lowStockThreshold")}</label>
        <p className="text-xs text-muted">Shoppers see "Only a few left" and the dashboard flags the variant at this level.</p>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-1 font-serif text-2xl">Reviews</legend>
        <label className="block text-sm">Moderation
          <select value={mod} onChange={(e) => setMod(e.target.value)} className={field}>
            <option value="auto">Automatic: publish clean reviews at once</option>
            <option value="manual">Manual: hold every review for approval</option>
          </select>{note("reviewModeration")}</label>
        <p className="text-xs text-muted">Reviews with flagged text always wait for an admin, in either mode.</p>
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save settings"}</Button>
        <p role={msg?.ok === false ? "alert" : "status"} className={`text-sm ${msg?.ok ? "text-ok" : "text-danger"}`}>{msg?.text}</p>
      </div>
    </form>
  );
}
