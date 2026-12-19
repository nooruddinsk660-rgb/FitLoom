import Link from "next/link";
import { inr } from "@/lib/cn";
import type { PublicProduct } from "@/domain/catalogue/mappers";
import { StarRating } from "@/components/reviews/StarRating";
import { ProductImage } from "./ProductImage";

/** `heading` is the level of the product name: h2 when the list sits directly under the page title, h3 when it sits under a section heading. */
export function ProductCard({ p, rating, heading: Heading = "h3" }: { p: PublicProduct; rating?: { average: number; count: number }; heading?: "h2" | "h3" }) {
  return (
    <Link href={`/product/${p.slug}`} className="group block">
      <ProductImage product={p} className="transition-opacity group-hover:opacity-90" />
      <p className="mt-3 text-sm text-muted">{p.brand}</p>
      <Heading className="font-serif text-lg leading-snug">{p.name}</Heading>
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
