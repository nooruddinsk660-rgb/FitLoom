import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { Container } from "@/components/ui/Container";
import { computeTotals } from "@/domain/checkout/totals";
import { getShippingConfig } from "@/server/settings";
import { getCart } from "@/server/cart";
import { getLastAddress } from "@/server/orders-read";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await getSession(); // middleware guarantees a session
  const cart = await getCart(session!.sub);
  if (!cart.canCheckout) redirect("/cart");
  const defaults = await getLastAddress(session!.sub).catch(() => null);
  return (
    <Container className="py-12 md:py-16">
      <h1 className="mb-10 text-4xl md:text-5xl">Checkout</h1>
      <CheckoutForm cart={cart} totals={computeTotals(cart, await getShippingConfig())} defaults={defaults} />
    </Container>
  );
}
