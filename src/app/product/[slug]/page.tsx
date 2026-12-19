import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductImage } from "@/components/shop/ProductImage";
import { VariantPicker } from "@/components/shop/VariantPicker";
import { categoryLabel } from "@/domain/catalogue/categories";
import { getProductBySlug, listProducts } from "@/server/catalogue";
import { parseListParams } from "@/domain/catalogue/query";
import { discountPercent } from "@/domain/catalogue/mappers";
import { inr } from "@/lib/cn";
import { getSession } from "@/server/session";
import { isWishlisted } from "@/server/cart";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { StarRating } from "@/components/reviews/StarRating";
import { compareHref } from "@/domain/compare/engine";
import { getReviewSummary, listReviews } from "@/server/reviews-read";

export const dynamic = "force-dynamic";
type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug(params.slug);
  return p ? { title: `${p.name} by ${p.brand}`, description: p.description.slice(0, 160) } : { title: "Product not found" };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProductBySlug(params.slug);
  if (!p) notFound();
  const session = await getSession();
  const wishlisted = session ? await isWishlisted(session.sub, p.id).catch(() => false) : false;
  const similar = (await listProducts(parseListParams(new URLSearchParams({ category: p.category, pageSize: "5" })))).items.filter((x) => x.id !== p.id).slice(0, 4);
  const reviewData = await Promise.all([getReviewSummary(p.id), listReviews(p.id, "recent", 1)]).catch(() => null); // reviews failing must not break the product page
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, brand: { "@type": "Brand", name: p.brand }, description: p.description,
    offers: { "@type": "Offer", priceCurrency: "INR", price: (p.pricePaise / 100).toFixed(2), availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
    ...(reviewData && reviewData[0].count > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: reviewData[0].average, reviewCount: reviewData[0].count } }) };

  return (
    <Container className="py-10 md:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href="/shop" className="hover:text-ink">Shop</Link> / <Link href={`/category/${p.category}`} className="hover:text-ink">{categoryLabel(p.category)}</Link>
      </nav>
      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16">
        <div className="grid grid-cols-2 gap-3">
          {p.images.length ? p.images.map((src, i) => <img key={src} src={src} alt={`${p.name}, view ${i + 1}`} className={`aspect-[4/5] w-full object-cover ${i === 0 ? "col-span-2" : ""}`} />)
            : <ProductImage product={p} className="col-span-2" />}
        </div>
        <div>
          <p className="text-muted">{p.brand}</p>
          <h1 className="mt-1 text-4xl md:text-5xl">{p.name}</h1>
          {reviewData && reviewData[0].count > 0 && <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm"><StarRating value={reviewData[0].average ?? 0} /><span className="text-muted">{reviewData[0].average} ({reviewData[0].count})</span></a>}
          {p.discountPercent > 0 && <p className="mt-3 text-sm"><s className="text-muted">{inr(p.mrpPaise)}</s> <span className="text-ok">{discountPercent(p.mrpPaise, p.pricePaise)}% off</span></p>}
          <p className="mt-1 text-xs text-muted">Inclusive of {p.taxPercent}% tax.</p>
          {p.isDemo && <p className="mt-3 inline-block border border-line px-2 py-1 text-xs text-muted">Demo product</p>}
          <div className="mt-8"><VariantPicker product={p} signedIn={!!session} wishlisted={wishlisted} /></div>
          <section className="mt-10 space-y-4 text-sm" aria-label="Product details">
            <h2 className="text-xl">Details</h2>
            <p>{p.description}</p>
            <dl className="grid grid-cols-[7rem_1fr] gap-y-2">
              <dt className="text-muted">Fabric</dt><dd>{p.fabric}</dd>
              <dt className="text-muted">Cut</dt><dd className="capitalize">{p.cut}</dd>
              <dt className="text-muted">Care</dt><dd>{p.care || "Not provided"}</dd>
              {p.seller && (<><dt className="text-muted">Sold by</dt><dd>{p.seller.name}{p.seller.verified ? "" : " (not yet verified)"}</dd></>)}
            </dl>
          </section>
        </div>
      </div>
      {reviewData && <ReviewsSection slug={p.slug} summary={reviewData[0]} initial={reviewData[1]} signedIn={!!session} />}

      {similar.length > 0 && (
        <section className="mt-24" aria-label="Similar products">
          <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-3xl">More in {categoryLabel(p.category)}</h2><Link href={compareHref([p.slug, ...similar.slice(0, 2).map((s) => s.slug)])} className="text-sm underline underline-offset-4">Compare with similar</Link></div>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{similar.map((s) => <li key={s.id}><ProductCard p={s} /></li>)}</ul>
        </section>
      )}
    </Container>
  );
}
