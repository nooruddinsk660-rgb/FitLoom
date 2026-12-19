import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ProductListing } from "@/components/shop/ProductListing";
import { CATEGORIES } from "@/domain/catalogue/categories";
import type { RawParams } from "@/lib/url";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default function SearchPage({ searchParams }: { searchParams: RawParams }) {
  const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 80) : "";
  return (
    <Container className="py-12">
      <h1 className="text-4xl md:text-5xl">Search</h1>
      <form action="/search" method="get" role="search" className="my-8 flex max-w-xl gap-3">
        <input name="q" defaultValue={q} type="search" aria-label="Search products" placeholder="Name, brand or fabric" className="h-11 flex-1 border border-line bg-paper px-3 outline-none focus:border-ink" />
        <Button type="submit">Search</Button>
      </form>
      {q ? <ProductListing basePath="/search" searchParams={{ ...searchParams, q }} /> : (
        <div>
          <p className="text-muted">Search by name, brand or fabric, or browse a category.</p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">{CATEGORIES.map((c) => <li key={c.slug}><Link className="underline underline-offset-4" href={`/category/${c.slug}`}>{c.label}</Link></li>)}</ul>
        </div>
      )}
    </Container>
  );
}
