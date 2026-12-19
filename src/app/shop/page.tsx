import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { ProductListing } from "@/components/shop/ProductListing";
import type { RawParams } from "@/lib/url";

export const metadata: Metadata = { title: "Shop" };
export const dynamic = "force-dynamic";

export default function ShopPage({ searchParams }: { searchParams: RawParams }) {
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl md:text-5xl">Shop</h1>
      <ProductListing basePath="/shop" searchParams={searchParams} />
    </Container>
  );
}
