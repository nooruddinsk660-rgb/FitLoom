import Link from "next/link";
import { inr } from "@/lib/cn";
import { colourHex } from "@/lib/colours";
import type { PublicProduct } from "@/domain/catalogue/mappers";
import { StarRating } from "@/components/reviews/StarRating";
import { ProductImage } from "./ProductImage";

/** `heading` is the level of the product name: h2 when the list sits directly under the page title, h3 when it sits under a section heading. */
export function ProductCard({ p, rating, heading: Heading = "h3" }: { p: PublicProduct; rating?: { average: number; count: number }; heading?: "h2" | "h3" }) {
  const colours = [...new Set(p.variants.map((v) => v.colour))];
  return (
    <Link href={`/product/${p.slug}`} className="group block focus-visible:outline-offset-4">
      <div className="relative overflow-hidden border border-line bg-paper">
        <ProductImage product={p} className="transition-transform duration-300 ease-out group-hover:scale-[1.03]" />
        {p.discountPercent > 0 && (
          <span className="absolute left-2.5 top-2.5 bg-ok px-2 py-0.5 text-[11px] font-semibold tracking-wide text-paper">
            {p.discountPercent}% off
          </span>
        )}
        {!p.inStock && (
          <span className="absolute right-2.5 top-2.5 bg-ink px-2 py-0.5 text-[11px] font-medium text-paper">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{p.brand}</p>
        {colours.length > 0 && (
          <ul className="flex items-center gap-1" aria-label={`Available colours: ${colours.join(", ")}`}>
            {colours.slice(0, 4).map((c) => (
              <li key={c} title={c} style={{ backgroundColor: colourHex(c) }} className="h-2.5 w-2.5 rounded-full border border-ink/25" />
            ))}
          </ul>
        )}
      </div>
      <Heading className="font-serif text-lg leading-snug transition-colors duration-150 group-hover:text-claret">{p.name}</Heading>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-medium">{inr(p.pricePaise)}</span>
        {p.discountPercent > 0 && (<><s className="text-muted">{inr(p.mrpPaise)}</s><span className="text-ok">{p.discountPercent}% off</span></>)}
      </p>
      {rating && rating.count > 0 && <p className="mt-1 text-sm"><StarRating value={rating.average} /> <span className="text-muted">({rating.count})</span></p>}
      {!p.inStock && <p className="mt-1 text-sm text-muted">Sold out</p>}
      {p.isDemo && <p className="mt-1 text-xs text-muted">Demo product</p>}
    </Link>
  );
}
