import Link from "next/link";
import { Container } from "@/components/ui/Container";

const cols = [
  { title: "Shop", links: [["All products", "/shop"], ["New arrivals", "/shop?sort=new"], ["Compare", "/compare"]] },
  { title: "Your account", links: [["Wardrobe room", "/account/wardrobe"], ["Fit Passport", "/fit-passport"], ["Memory and privacy", "/account/memory"], ["Orders", "/orders"]] },
  { title: "Help", links: [["Shipping", "/shipping-policy"], ["Returns", "/return-policy"], ["Contact", "/contact"]] },
  { title: "Company", links: [["About", "/about"], ["Privacy policy", "/privacy-policy"], ["Terms", "/terms"]] },
] as const;

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-paper">
      <Container className="grid gap-10 py-16 md:grid-cols-[1.5fr_repeat(4,1fr)]">
        <div>
          <p className="font-serif text-3xl tracking-tight">FitLoom<span aria-hidden="true" className="text-[#D98296]">.</span></p>
          <p className="mt-3 max-w-xs text-sm text-paper/75">Memory-first Indian menswear. Tailored charts, honest sizing evidence, and long-term memory you control.</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-paper/60">{c.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-paper/85">
              {c.links.map(([l, h]) => <li key={h}><Link href={h} className="transition-colors hover:text-paper hover:underline underline-offset-4">{l}</Link></li>)}
            </ul>
          </nav>
        ))}
      </Container>
      <div className="border-t border-paper/15">
        <Container className="flex flex-wrap items-center justify-between gap-2 py-5 text-xs text-paper/60">
          <span>© 2026 FitLoom. Prices in INR, inclusive of taxes where shown.</span>
          <span>Studio1 Buildathon 2026 · Built on Geniffy</span>
        </Container>
      </div>
    </footer>
  );
}
