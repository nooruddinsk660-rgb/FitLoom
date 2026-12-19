"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CATEGORIES } from "@/domain/catalogue/categories";
import { COLOUR_OPTIONS, DISLIKES, FABRICS, MEASURES, STYLES, USED_BY_ENGINE, type ProfileDTO } from "@/domain/fit-passport/model";
import { ChipGroup } from "./ChipGroup";

const input = "mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink";
const FITS = [["slim", "Slim", "Close to the body"], ["regular", "Regular", "Room to move"], ["relaxed", "Relaxed", "Loose and easy"]] as const;

export function PassportForm({ profile, brandOptions }: { profile: ProfileDTO; brandOptions: string[] }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true); setMsg(null);
    const f = new FormData(e.currentTarget);
    const all = (k: string) => f.getAll(k).map(String);
    const body: Record<string, unknown> = {
      preferredFit: f.get("preferredFit") || null, styles: all("styles"), fabrics: all("fabrics"), colours: all("colours"),
      categories: all("categories"), brands: all("brands"), dislikes: all("dislikes"),
      budgetMin: f.get("budgetMin"), budgetMax: f.get("budgetMax"),
    };
    for (const [k] of MEASURES) body[k] = f.get(k);
    try {
      const res = await fetch("/api/fit-passport", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save. Please try again." }); return; }
      setMsg({ ok: true, text: data.memory === "failed" ? "Saved. We could not update your shopping memory this time; your next save will retry it."
        : data.memory === "saved" ? "Saved, and your preferences were added to your shopping memory." : "Saved." });
    } catch { setMsg({ ok: false, text: "Network error. Check your connection and try again." }); }
    finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-12">
      <section aria-labelledby="prefs" className="space-y-8 border-t border-ink pt-6">
        <h2 id="prefs" className="text-3xl">Your style</h2>
        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Preferred fit</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {FITS.map(([v, label, hint]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="preferredFit" value={v} defaultChecked={profile.preferredFit === v} className="peer sr-only" />
                <span className="block border border-line bg-paper p-4 peer-checked:border-claret peer-checked:ring-1 peer-checked:ring-claret peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-claret">
                  <span className="block font-serif text-xl">{label}</span><span className="text-sm text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <ChipGroup name="styles" legend="Styles you like" options={STYLES} selected={profile.styles} />
        <ChipGroup name="fabrics" legend="Fabrics you prefer" options={FABRICS} selected={profile.fabrics} />
        <ChipGroup name="colours" legend="Favourite colours" options={COLOUR_OPTIONS} selected={profile.colours} />
        <ChipGroup name="categories" legend="What you shop for" options={CATEGORIES.map((c) => c.slug)} selected={profile.categories} />
        <ChipGroup name="brands" legend="Brands you like" options={brandOptions} selected={profile.brands} />
        <ChipGroup name="dislikes" legend="Things to avoid" options={DISLIKES} selected={profile.dislikes} />
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Budget per item, in rupees</legend>
          <div className="flex max-w-sm items-center gap-3">
            <input name="budgetMin" type="number" min={0} inputMode="numeric" placeholder="Min" aria-label="Minimum budget" defaultValue={profile.budgetMin ?? ""} className={input} />
            <span className="text-muted">to</span>
            <input name="budgetMax" type="number" min={0} inputMode="numeric" placeholder="Max" aria-label="Maximum budget" defaultValue={profile.budgetMax ?? ""} className={input} />
          </div>
        </fieldset>
      </section>

      <section aria-labelledby="meas" className="border-t border-ink pt-6">
        <h2 id="meas" className="text-3xl">Measurements</h2>
        <p className="mt-2 max-w-prose text-sm text-muted">Optional. You never need them to browse or buy. They stay in your FitLoom account and are not sent to the AI memory. Today, chest and shoulder are used for shirt size suggestions; the rest are saved for future categories. All in centimetres.</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {MEASURES.map(([k, label, min, max]) => (
            <label key={k} className="block text-sm">
              {label}{USED_BY_ENGINE.includes(k) && <span className="ml-2 text-xs text-muted">used for size suggestions</span>}
              <input name={k} type="number" step="0.5" min={min} max={max} inputMode="decimal" defaultValue={profile[k] ?? ""} className={input} />
            </label>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save Fit Passport"}</Button>
        <p role="status" className={msg && !msg.ok ? "text-sm text-danger" : "text-sm text-muted"}>{msg?.text}</p>
      </div>
    </form>
  );
}
