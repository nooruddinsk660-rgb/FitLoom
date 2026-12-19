import Link from "next/link";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { getCartCount } from "@/server/cart";
import { getSession } from "@/server/session";
import { MobileNav } from "./MobileNav";
import { NAV } from "./nav";

const icon = "grid h-11 w-11 place-items-center transition-colors hover:bg-claret-tint hover:text-claret";

export async function Header() {
  const session = await getSession(); // reading cookies is what makes the page dynamic; keep it outside the try
  let cartCount = 0;
  if (session) { try { cartCount = await getCartCount(session.sub); } catch { /* a database hiccup must not break every page */ } }
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bone/95 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <MobileNav />
          <Link href="/" className="font-serif text-2xl font-medium tracking-tight text-ink">
            FitLoom<span aria-hidden="true" className="text-claret">.</span>
          </Link>
        </div>
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[0.95rem] font-medium text-ink/85 transition-colors hover:text-claret hover:underline underline-offset-8">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center">
          <Link href="/search" aria-label="Search" className={icon}><Search size={20} /></Link>
          <Link href="/account" aria-label="Account" className={`${icon} hidden sm:grid`}><User size={20} /></Link>
          <Link href="/wishlist" aria-label="Wishlist" className={`${icon} hidden sm:grid`}><Heart size={20} /></Link>
          <Link href="/cart" aria-label={`Bag, ${cartCount} items`} className={`${icon} relative`}>
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-claret px-1 text-[0.65rem] font-semibold text-paper">{cartCount}</span>}
          </Link>
        </div>
      </Container>
    </header>
  );
}
