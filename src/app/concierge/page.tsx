import type { Metadata } from "next";
import Link from "next/link";
import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { MemorySwitch } from "@/components/concierge/MemorySwitch";
import { Container } from "@/components/ui/Container";
import { getConsent } from "@/server/fit-passport";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Concierge" };
export const dynamic = "force-dynamic";

export default async function ConciergePage() {
  const session = await getSession(); // middleware guarantees a session
  const consent = await getConsent(session!.sub);
  return (
    <Container className="max-w-3xl py-12 md:py-16">
      <h1 className="text-4xl md:text-6xl">Shopping concierge</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">Ask in your own words. It reads live catalogue data and quotes the size engine, and says so when it does not know. Recommendations link to real products. <Link href="/fit-passport" className="underline underline-offset-4">Improve your suggestions in the Fit Passport.</Link></p>
      <div className="mt-8 border border-line bg-paper p-4"><MemorySwitch initial={consent} /></div>
      <div className="mt-8"><ConciergeChat /></div>
    </Container>
  );
}
