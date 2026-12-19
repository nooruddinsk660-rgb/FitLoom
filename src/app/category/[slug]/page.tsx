import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { ProductListing } from "@/components/shop/ProductListing";
import { CATEGORIES, categoryLabel } from "@/domain/catalogue/categories";
import type { RawParams } from "@/lib/url";

export const dynamic = "force-dynamic";
type Props = { params: { slug: string }; searchParams: RawParams };

export function generateMetadata({ params }: Props): Metadata {
  return { title: categoryLabel(params.slug) };
}

export default function CategoryPage({ params, searchParams }: Props) {
  if (!CATEGORIES.some((c) => c.slug === params.slug)) notFound();
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl md:text-5xl">{categoryLabel(params.slug)}</h1>
      <ProductListing basePath={`/category/${params.slug}`} searchParams={searchParams} fixedCategory={params.slug} />
    </Container>
  );
}
