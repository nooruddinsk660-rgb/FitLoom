"use client";
import { useMemo, useState } from "react";
import { cn, inr } from "@/lib/cn";
import { colourHex } from "@/lib/colours";
import type { PublicProduct } from "@/domain/catalogue/mappers";
import { FitLens } from "@/components/fit-lens/FitLens";
import { FitPanel } from "./FitPanel";
import { PurchaseActions } from "./PurchaseActions";
import { useFit } from "./useFit";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SizeViewer, type SizeRow } from "@/components/viewer3d/SizeViewer";
import { drawableShirt, SHIRT_VIEWER_CATEGORIES } from "@/domain/3d/shirt";

export function VariantPicker({ product, signedIn = false, wishlisted = false }: { product: PublicProduct; signedIn?: boolean; wishlisted?: boolean }) {
  const colours = useMemo(() => [...new Set(product.variants.map((v) => v.colour))], [product]);
  const sizes = useMemo(() => {
    const m = new Map<string, number>();
    product.variants.forEach((v) => m.set(v.size, v.order));
    return [...m].sort((a, b) => a[1] - b[1]).map(([s]) => s);
  }, [product]);
  const [colour, setColour] = useState(() => colours.find((c) => product.variants.some((v) => v.colour === c && v.inStock)) ?? colours[0]);
  const [size, setSize] = useState<string | null>(null);

  const fit = useFit(product.slug, colour, signedIn);
  const suggested = fit.state.status === "ready" && fit.state.data.result.status === "ok" ? fit.state.data.result.recommendedSize : undefined;

  const variantOf = (s: string) => product.variants.find((v) => v.colour === colour && v.size === s);
  const selected = size ? variantOf(size) : undefined;
  const chart = sizes.map(variantOf).filter((v): v is NonNullable<typeof v> => !!v);
  const hasChart = chart.some((v) => v.chestCm || v.shoulderCm || v.lengthCm || v.sleeveCm);
  const hasSleeve = chart.some((v) => v.sleeveCm != null);
  // The 3D viewer needs a complete chart (all four numbers) for at least two sizes; anything less gets no viewer rather than a guess.
  const viewerRows = useMemo<SizeRow[]>(() => !SHIRT_VIEWER_CATEGORIES.includes(product.category) ? [] : sizes.flatMap((s) => {
    const v = product.variants.find((x) => x.colour === colour && x.size === s); const m = v ? drawableShirt(v) : null; return m ? [{ size: s, m }] : [];
  }), [product, sizes, colour]);
  const status = !selected ? "Select a size." : !selected.inStock ? "Sold out in this size." : selected.lowStock ? "Only a few left." : "In stock.";

  return (
    <div>
      <p className="text-2xl font-medium">{inr(selected?.pricePaise ?? product.pricePaise)}</p>

      <fieldset className="mt-8">
        <legend className="text-sm"><span className="font-semibold">Colour</span> <span className="text-muted">{colour}</span></legend>
        <div className="mt-3 flex flex-wrap gap-3">
          {colours.map((c) => (
            <button key={c} type="button" aria-label={c} aria-pressed={c === colour}
              onClick={() => { setColour(c); if (size && !product.variants.find((v) => v.colour === c && v.size === size)?.inStock) setSize(null); }}
              style={{ backgroundColor: colourHex(c) }}
              className={cn("h-9 w-9 border border-ink/20", c === colour && "outline outline-2 outline-offset-2 outline-ink")} />
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="text-sm font-semibold">Size</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {sizes.map((s) => {
            const v = variantOf(s);
            const out = !v || !v.inStock;
            return (
              <button key={s} type="button" disabled={out} aria-pressed={s === size} onClick={() => setSize(s)}
                className={cn("relative h-11 min-w-12 border px-3 text-sm", s === size ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink",
                  out && "cursor-not-allowed text-muted line-through opacity-60 hover:border-line")}>
                {s}
                {s === suggested && <><span aria-hidden className="absolute right-1 top-1 h-1.5 w-1.5 bg-claret" /><span className="sr-only"> (suggested for you)</span></>}
              </button>
            );
          })}
        </div>
        <p role="status" className="mt-3 text-sm text-muted">{status}</p>
      </fieldset>

      <PurchaseActions productId={product.id} slug={product.slug} variantId={selected?.inStock ? selected.id : null} signedIn={signedIn} wishlisted={wishlisted} />

      <FitPanel state={fit.state} slug={product.slug} onRetry={fit.retry}
        onPick={(s) => { if (variantOf(s)?.inStock) setSize(s); }} canPick={(s) => !!variantOf(s)?.inStock} />

      {fit.state.status === "ready" && fit.state.data.lens && (() => {
        const activeSize = size ?? suggested ?? chart[0]?.size;
        const g = activeSize ? variantOf(activeSize) : undefined;
        if (!g || (g.chestCm == null && g.shoulderCm == null)) return null;
        return (
          <FitLens
            body={fit.state.data.lens.body}
            garment={{ size: g.size, chestCm: g.chestCm, shoulderCm: g.shoulderCm }}
            cut={product.cut as "slim" | "regular" | "relaxed"}
            preferredFit={fit.state.data.lens.preferredFit}
          />
        );
      })()}

      {viewerRows.length >= 2 && <SizeViewer colourName={colour} colourHex={colourHex(colour)} rows={viewerRows} size={size} />}

      <section id="garment-measurements" className="mt-10 scroll-mt-24" aria-label="Garment measurements">
        <h2 className="text-xl">Garment measurements</h2>
        {hasChart ? (
          <ScrollRegion label="Garment measurements table" className="mt-3">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Garment measurements in centimetres</caption>
              <thead><tr className="border-b border-line text-muted"><th className="py-2 pr-4 font-normal">Size</th><th className="pr-4 font-normal">Chest</th><th className="pr-4 font-normal">Shoulder</th><th className={hasSleeve ? "pr-4 font-normal" : "font-normal"}>Length</th>{hasSleeve && <th className="font-normal">Sleeve</th>}</tr></thead>
              <tbody>
                {chart.map((v) => (
                  <tr key={v.size} className={cn("border-b border-line", v.size === size && "bg-claret-tint")}>
                    <th scope="row" className="py-2 pr-4 font-medium">{v.size}</th>
                    <td className="pr-4">{v.chestCm ?? "–"}</td><td className="pr-4">{v.shoulderCm ?? "–"}</td><td className={hasSleeve ? "pr-4" : undefined}>{v.lengthCm ?? "–"}</td>{hasSleeve && <td>{v.sleeveCm ?? "–"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted">Measurements are of the garment, in centimetres.</p>
          </ScrollRegion>
        ) : <p className="mt-3 text-sm text-muted">No measurements have been provided for this product yet.</p>}
      </section>
    </div>
  );
}
