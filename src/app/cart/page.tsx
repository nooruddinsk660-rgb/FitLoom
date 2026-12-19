import type { Metadata } from "next";
import { CartContents } from "@/components/cart/CartContents";
import { Container } from "@/components/ui/Container";
import { getCart } from "@/server/cart";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Your bag" };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const session = await getSession(); // middleware guarantees a session
  const cart = await getCart(session!.sub);
  return (
    <Container className="py-12 md:py-16">
      <h1 className="mb-10 text-4xl md:text-5xl">Your bag</h1>
      <CartContents initial={cart} />
    </Container>
  );
}
