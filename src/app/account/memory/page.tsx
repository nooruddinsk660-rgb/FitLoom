import type { Metadata } from "next";
import Link from "next/link";
import { ActivityPanel } from "@/components/memory/ActivityPanel";
import { DangerZone } from "@/components/memory/DangerZone";
import { MemoryConstellation } from "@/components/memory/MemoryConstellation";
import { MemoryList } from "@/components/memory/MemoryList";
import { MemorySummary } from "@/components/memory/MemorySummary";
import { MemorySwitch } from "@/components/concierge/MemorySwitch";
import { Container } from "@/components/ui/Container";
import { getOverview } from "@/server/memory-controls";
import { memoryDeps } from "@/server/memory-deps";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Memory and privacy" };
export const dynamic = "force-dynamic";

const H2 = ({ id, children }: { id: string; children: string }) => <h2 id={id} className="mb-5 text-3xl">{children}</h2>;

export default async function MemoryPage() {
  const session = await getSession(); // middleware guarantees a session
  const o = await getOverview(memoryDeps(), session!.sub);
  return (
    <Container className="max-w-3xl py-12 md:py-16">
      <h1 className="text-4xl md:text-6xl">Memory and privacy</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">See what FitLoom remembers about you, where it came from, and change or erase any of it. Measurements and orders live in your account, not in the memory. <Link href="/fit-passport" className="underline underline-offset-4">Edit your Fit Passport.</Link></p>

      <div className="mt-8 border border-line bg-paper p-4"><MemorySwitch initial={o.consent} /></div>

      <section aria-labelledby="sum" className="mt-14"><H2 id="sum">What FitLoom remembers</H2><MemorySummary /></section>
      <section aria-labelledby="map" className="mt-14"><H2 id="map">Memory map</H2><MemoryConstellation initial={o.memory} /></section>
      <section aria-labelledby="list" className="mt-14"><H2 id="list">Your memories</H2><MemoryList initial={o.memory} /></section>
      <section aria-labelledby="act" className="mt-14"><H2 id="act">Activity</H2><ActivityPanel rows={o.activity} /></section>
      <section aria-labelledby="exp" className="mt-14">
        <H2 id="exp">Download your data</H2>
        <p className="max-w-prose text-sm text-muted">A JSON file with your account, Fit Passport, fit feedback, wishlist, orders, activity and everything in your shopping memory, including older and corrected values.</p>
        <a href="/api/memory/export" download className="mt-4 inline-flex h-11 items-center border border-ink px-6 hover:bg-ink hover:text-paper">Download my data</a>
      </section>
      <section aria-labelledby="danger" className="mt-14"><H2 id="danger">Erase</H2><DangerZone /></section>
    </Container>
  );
}
