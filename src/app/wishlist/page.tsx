import type { Metadata } from "next";
import { WishlistGrid } from "@/components/cart/WishlistGrid";
import { Container } from "@/components/ui/Container";
import { getWishlist } from "@/server/cart";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Wishlist" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const session = await getSession(); // middleware guarantees a session
  const items = await getWishlist(session!.sub);
  return (
    <Container className="py-12 md:py-16">
      <h1 className="mb-10 text-4xl md:text-5xl">Wishlist</h1>
      <WishlistGrid initial={items} />
    </Container>
  );
}
