"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CATEGORIES } from "@/domain/catalogue/categories";
import { GST_SLABS, PRODUCT_STATUSES, slugify } from "@/domain/admin/product";
import type { AdminProductForm } from "@/server/admin-read";

type Num = string | number;
interface Row { id?: string; sku: string; size: string; sizeOrder: Num; colour: string; stock: Num; priceOverride: Num; chestCm: Num; shoulderCm: Num; lengthCm: Num; sleeveCm: Num; status: string }
type Values = Omit<AdminProductForm, "variants" | "images"> & { images: string; variants: Row[] };

const blankRow = (): Row => ({ sku: "", size: "", sizeOrder: 0, colour: "", stock: 0, priceOverride: "", chestCm: "", shoulderCm: "", lengthCm: "", sleeveCm: "", status: "ACTIVE" });
const blank = (): Values => ({ name: "", slug: "", brand: "", category: CATEGORIES[0].slug, subcategory: "", description: "", fabric: "", cut: "regular", care: "", stretch: 0, mrp: "" as unknown as number,
  price: "" as unknown as number, taxPercent: 5, images: "", status: "DRAFT", sellerId: "", variants: [blankRow()] });
const field = "mt-1 h-10 w-full border border-line bg-paper px-2 outline-none focus:border-ink";
const lab = "block text-sm";

export function ProductForm({ mode, id, initial, sellers, archivedVariants = 0 }: { mode: "new" | "edit"; id?: string; initial: AdminProductForm | null; sellers: { id: string; name: string; verified: boolean }[]; archivedVariants?: number }) {
  const router = useRouter();
  const [v, setV] = useState<Values>(initial ? { ...initial, images: initial.images.join("\n"), variants: initial.variants as Row[] } : blank());
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((x) => ({ ...x, [k]: val }));
  const setRow = (i: number, patch: Partial<Row>) => setV((x) => ({ ...x, variants: x.variants.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true); setMsg(null);
    const body = { ...v, images: v.images.split("\n").map((s) => s.trim()).filter(Boolean) };
    try {
      const res = await fetch(mode === "new" ? "/api/admin/products" : `/api/admin/products/${id}`, { method: mode === "new" ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save the product." }); return; }
      if (mode === "new") router.push(`/admin/products/${data.id}`);
      else { setMsg({ ok: true, text: data.archived ? `Saved. ${data.archived} removed variant(s) were archived.` : "Saved." }); router.refresh(); }
    } catch { setMsg({ ok: false, text: "Network error. Nothing was saved." }); } finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-10">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-serif text-2xl">Details</legend>
        <label className={`${lab} sm:col-span-2`}>Name<input name="name" required value={v.name} onChange={(e) => { set("name", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} className={field} /></label>
        <label className={lab}>Address (slug)<input name="slug" required value={v.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} className={field} /><span className="text-xs text-muted">/product/{v.slug || "..."}</span></label>
        <label className={lab}>Brand<input name="brand" required value={v.brand} onChange={(e) => set("brand", e.target.value)} className={field} /></label>
        <label className={lab}>Category<select name="category" value={v.category} onChange={(e) => set("category", e.target.value)} className={field}>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select></label>
        <label className={lab}>Subcategory (optional)<input name="subcategory" value={v.subcategory} onChange={(e) => set("subcategory", e.target.value)} className={field} /></label>
        <label className={`${lab} sm:col-span-2`}>Description<textarea name="description" rows={3} value={v.description} onChange={(e) => set("description", e.target.value)} className="mt-1 w-full border border-line bg-paper p-2 outline-none focus:border-ink" /></label>
        <label className={lab}>Fabric<input name="fabric" required value={v.fabric} onChange={(e) => set("fabric", e.target.value)} className={field} /></label>
        <label className={lab}>Cut<select name="cut" value={v.cut} onChange={(e) => set("cut", e.target.value)} className={field}>{["slim", "regular", "relaxed"].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className={lab}>Stretch, 0 to 1<input name="stretch" type="number" step="0.05" min={0} max={1} value={v.stretch} onChange={(e) => set("stretch", e.target.value as unknown as number)} className={field} /></label>
        <label className={lab}>Care instructions<input name="care" value={v.care} onChange={(e) => set("care", e.target.value)} className={field} /></label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-serif text-2xl">Pricing and visibility</legend>
        <label className={lab}>MRP, rupees<input name="mrp" type="number" step="0.01" min={1} required value={v.mrp} onChange={(e) => set("mrp", e.target.value as unknown as number)} className={field} /></label>
        <label className={lab}>Selling price, rupees<input name="price" type="number" step="0.01" min={1} required value={v.price} onChange={(e) => set("price", e.target.value as unknown as number)} className={field} /></label>
        <label className={lab}>GST included<select name="taxPercent" value={v.taxPercent} onChange={(e) => set("taxPercent", Number(e.target.value))} className={field}>{GST_SLABS.map((g) => <option key={g} value={g}>{g}%</option>)}</select></label>
        <label className={lab}>Status<select name="status" value={v.status} onChange={(e) => set("status", e.target.value)} className={field}>{PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}</select><span className="text-xs text-muted">Only active products are shown in the shop.</span></label>
        <label className={`${lab} sm:col-span-2`}>Seller<select name="sellerId" value={v.sellerId} onChange={(e) => set("sellerId", e.target.value)} className={field}><option value="">No seller</option>{sellers.map((s) => <option key={s.id} value={s.id}>{s.name}{s.verified ? " (verified)" : " (not verified)"}</option>)}</select></label>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-serif text-2xl">Images</legend>
        <label className={lab}>Image links, one per line (https only, up to 8; the first is the main photo)<textarea name="images" rows={4} value={v.images} onChange={(e) => set("images", e.target.value)} className="mt-1 w-full border border-line bg-paper p-2 font-mono text-xs outline-none focus:border-ink" /></label>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-serif text-2xl">Variants</legend>
        <p className="mb-4 max-w-prose text-sm text-muted">One row per size and colour. Measurements are of the garment, in centimetres, and power the size suggestions. Removing a row archives it; orders and bags that point to it stay intact.{archivedVariants > 0 && ` ${archivedVariants} archived variant(s) are hidden; adding the same size and colour again restores them.`}</p>
        <ul className="space-y-4">
          {v.variants.map((r, i) => (
            <li key={r.id ?? `new-${i}`} className="border border-line bg-paper p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <label className={lab}>SKU<input aria-label={`SKU ${i + 1}`} required value={r.sku} onChange={(e) => setRow(i, { sku: e.target.value })} className={field} /></label>
                <label className={lab}>Size<input aria-label={`Size ${i + 1}`} required value={r.size} onChange={(e) => setRow(i, { size: e.target.value })} className={field} /></label>
                <label className={lab}>Size order<input aria-label={`Size order ${i + 1}`} type="number" value={r.sizeOrder} onChange={(e) => setRow(i, { sizeOrder: e.target.value })} className={field} /></label>
                <label className={lab}>Colour<input aria-label={`Colour ${i + 1}`} required value={r.colour} onChange={(e) => setRow(i, { colour: e.target.value })} className={field} /></label>
                <label className={lab}>Stock<input aria-label={`Stock ${i + 1}`} type="number" min={0} value={r.stock} onChange={(e) => setRow(i, { stock: e.target.value })} className={field} /></label>
                <label className={lab}>Chest<input aria-label={`Chest ${i + 1}`} type="number" step="0.5" value={r.chestCm} onChange={(e) => setRow(i, { chestCm: e.target.value })} className={field} /></label>
                <label className={lab}>Shoulder<input aria-label={`Shoulder ${i + 1}`} type="number" step="0.5" value={r.shoulderCm} onChange={(e) => setRow(i, { shoulderCm: e.target.value })} className={field} /></label>
                <label className={lab}>Length<input aria-label={`Length ${i + 1}`} type="number" step="0.5" value={r.lengthCm} onChange={(e) => setRow(i, { lengthCm: e.target.value })} className={field} /></label>
                <label className={lab}>Sleeve<input aria-label={`Sleeve ${i + 1}`} type="number" step="0.5" value={r.sleeveCm} onChange={(e) => setRow(i, { sleeveCm: e.target.value })} className={field} /></label>
                <label className={lab}>Price override<input aria-label={`Price override ${i + 1}`} type="number" step="0.01" value={r.priceOverride} onChange={(e) => setRow(i, { priceOverride: e.target.value })} className={field} /></label>
                <div className="flex items-end"><button type="button" onClick={() => setV((x) => ({ ...x, variants: x.variants.filter((_, j) => j !== i) }))} className="h-10 text-sm underline underline-offset-4">Remove</button></div>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setV((x) => ({ ...x, variants: [...x.variants, blankRow()] }))} className="mt-4 h-10 border border-ink px-4 text-sm hover:bg-ink hover:text-paper">Add variant</button>
      </fieldset>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-bone py-4">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : mode === "new" ? "Create product" : "Save changes"}</Button>
        <p role="status" className={msg && !msg.ok ? "text-sm text-danger" : "text-sm text-muted"}>{msg?.text}</p>
      </div>
    </form>
  );
}
