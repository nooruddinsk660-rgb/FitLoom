import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { StarRating } from "@/components/reviews/StarRating";
import { categoryLabel } from "@/domain/catalogue/categories";
import { compareHref, CRITERIA } from "@/domain/compare/engine";
import { FIT_RATING } from "@/domain/orders/feedback";
import { inr } from "@/lib/cn";
import type { Comparison } from "@/server/compare";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const hi = "bg-claret-tint font-medium";

export function CompareTable({ c }: { c: Comparison }) {
  const { products, inputs, summaries, consensus, result, signedIn } = c;
  const slugs = products.map((p) => p.slug);
  const cell = (i: number, best?: string | null) => `px-4 py-3 align-top ${best && best === products[i].slug ? hi : ""}`;
  const sizes = (i: number) => [...new Set(products[i].variants.filter((v) => v.inStock).sort((a, b) => a.order - b.order).map((v) => v.size))];

  return (
    <div>
      <section aria-labelledby="verdict-h" className="border border-ink bg-paper p-5">
        <h2 id="verdict-h" className="text-2xl">Best supported choice</h2>
        <p className="mt-2 max-w-prose">{result.explanation}</p>
        {result.used.length > 0 && <p className="mt-3 max-w-prose text-sm text-muted">Based on: {result.used.map((u) => `${u.label} (${Math.round(u.weight * 100)}%)`).join(", ")}. Weights are our stated judgement, not a measured truth.</p>}
        {result.skipped.length > 0 && <p className="mt-1 max-w-prose text-sm text-muted">Not used: {result.skipped.map((s) => `${s.label.toLowerCase()} (${s.reason})`).join("; ")}.</p>}
      </section>

      <ScrollRegion label="Product comparison" className="mt-8">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">Product comparison</caption>
          <thead>
            <tr>
              <td className="w-40" />
              {products.map((p) => (
                <th key={p.id} scope="col" className="px-4 pb-4 align-top font-normal">
                  <Link href={`/product/${p.slug}`} className="block"><ProductImage product={p} className="mb-3 max-w-[10rem]" /></Link>
                  <p className="text-muted">{p.brand}</p>
                  <Link href={`/product/${p.slug}`} className="font-serif text-xl hover:underline">{p.name}</Link>
                  {result.winner === p.slug && <p className="mt-1 inline-block bg-claret px-2 py-0.5 text-xs text-paper">Best supported</p>}
                  {!p.inStock && <p className="mt-1 text-xs text-muted">Sold out</p>}
                  <p className="mt-2"><Link href={compareHref(slugs.filter((s) => s !== p.slug))} className="text-xs underline underline-offset-4" aria-label={`Remove ${p.name} from comparison`}>Remove</Link></p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-y border-line">
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Price</th>
              {products.map((p, i) => <td key={p.id} className={cell(i, result.bestBy.price)}>{inr(p.pricePaise)}{p.discountPercent > 0 && <><br /><s className="text-muted">{inr(p.mrpPaise)}</s> <span className="text-ok">{p.discountPercent}% off</span></>}{result.bestBy.price === p.slug && <><br /><span className="text-xs text-muted">Lowest price</span></>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Fit for you</th>
              {inputs.map((x, i) => <td key={x.slug} className={cell(i, result.bestBy.fit)}>{!signedIn ? <Link className="underline underline-offset-4" href="/login?next=/compare">Sign in to see</Link>
                : x.fit?.status === "ok" ? <>Size {x.fit.recommendedSize}<br /><span className="text-muted">{x.fit.confidence} confidence</span></> : <><span className="text-muted">Not enough data.</span><br /><Link className="underline underline-offset-4" href="/fit-passport">Add measurements</Link></>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Verified reviews</th>
              {summaries.map((s, i) => <td key={products[i].id} className={cell(i, result.bestBy.reviews)}>{s.count > 0 ? <><StarRating value={s.average ?? 0} /> {s.average}<br /><span className="text-muted">{s.count} {s.count === 1 ? "review" : "reviews"}</span></> : <span className="text-muted">No reviews yet</span>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Fit, per reviewers</th>
              {consensus.map((k, i) => <td key={products[i].id} className={cell(i)}>{k ? `${k.share}% say it ${FIT_RATING[k.key].toLowerCase()}` : <span className="text-muted">Not enough reviews</span>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Would buy again</th>
              {summaries.map((s, i) => <td key={products[i].id} className={cell(i)}>{s.wouldBuyAgainPct !== null ? `${s.wouldBuyAgainPct}%` : <span className="text-muted">Not enough reviews</span>}</td>)}
            </tr>
            {([["Fabric", (i: number) => products[i].fabric], ["Cut", (i: number) => products[i].cut], ["Category", (i: number) => categoryLabel(products[i].category)], ["Care", (i: number) => products[i].care || "Not provided"]] as const).map(([l, f]) => (
              <tr key={l}><th scope="row" className="px-4 py-3 align-top font-normal text-muted">{l}</th>{products.map((p, i) => <td key={p.id} className={`${cell(i)} ${l === "Cut" ? "capitalize" : ""}`}>{f(i)}</td>)}</tr>
            ))}
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Sizes in stock</th>
              {products.map((p, i) => <td key={p.id} className={cell(i)}>{sizes(i).join(", ") || <span className="text-muted">None</span>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Seller</th>
              {products.map((p, i) => <td key={p.id} className={cell(i)}>{p.seller ? <>{p.seller.name}<br /><span className={p.seller.verified ? "text-ok" : "text-muted"}>{p.seller.verified ? "Verified" : "Not yet verified"}</span></> : <span className="text-muted">Not provided</span>}</td>)}
            </tr>
            <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Delivery and returns</th>
              {products.map((p, i) => <td key={p.id} className={cell(i)}>Confirmed at checkout.<br /><Link href="/return-policy" className="underline underline-offset-4">Return policy</Link></td>)}
            </tr>
            {result.used.length > 0 && <tr><th scope="row" className="px-4 py-3 align-top font-normal text-muted">Support score</th>
              {products.map((p, i) => <td key={p.id} className={cell(i)}>{result.overall[p.slug] === null ? "–" : `${Math.round((result.overall[p.slug] as number) * 100)}%`}</td>)}
            </tr>}
          </tbody>
        </table>
      </ScrollRegion>
      <p className="mt-4 max-w-prose text-xs text-muted">Criteria considered, in order of weight: {CRITERIA.map((c) => c.label.toLowerCase()).join(", ")}. A criterion counts only when it is known for every product and the products differ on it.</p>
    </div>
  );
}
