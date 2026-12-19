import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Container } from "@/components/ui/Container";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Account" };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const s = await getSession(); // middleware already guarantees a session
  return (
    <Container className="max-w-xl py-16">
      <h1 className="text-4xl">Your account</h1>
      <p className="mt-4 text-muted">{s?.name ?? "Shopper"} · {s?.email}</p>
      <ul className="mt-8 divide-y divide-line border-y border-line font-serif text-2xl">{[["Wardrobe room", "/account/wardrobe"], ["Orders", "/orders"], ["Fit Passport", "/fit-passport"], ["Memory and privacy", "/account/memory"], ["Wishlist", "/wishlist"], ["Shopping concierge", "/concierge"]].map(([l, h]) => <li key={h}><Link href={h} className="block py-4 hover:text-claret">{l}</Link></li>)}</ul>
      <div className="mt-8"><LogoutButton /></div>
    </Container>
  );
}
