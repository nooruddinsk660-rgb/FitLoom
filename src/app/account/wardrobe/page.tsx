import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { WardrobeRoom } from "@/components/wardrobe/WardrobeRoom";
import { getSession } from "@/server/session";
import { getWardrobeForUser } from "@/server/wardrobe";

export const metadata: Metadata = { title: "Wardrobe room" };
export const dynamic = "force-dynamic";

export default async function WardrobePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Faccount%2Fwardrobe");
  const data = await getWardrobeForUser(session.sub);

  return (
    <Container className="py-12 md:py-16">
      <h1 className="text-4xl md:text-6xl">Wardrobe room</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">
        Everything you own, saved, or logged for fit — laid out on one rail. Only your real FitLoom records appear here.{" "}
        <Link href="/account/memory" className="underline underline-offset-4">View your memory map.</Link>
      </p>
      <div className="mt-10">
        <WardrobeRoom data={data} />
      </div>
    </Container>
  );
}
