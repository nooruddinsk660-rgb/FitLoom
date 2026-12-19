import Link from "next/link";
import { Container } from "@/components/ui/Container";

const cols = [
  { title: "Shop", links: [["All products", "/shop"], ["New arrivals", "/shop?sort=new"], ["Compare", "/compare"]] },
  { title: "Your account", links: [["Orders", "/orders"], ["Fit Passport", "/fit-passport"], ["Memory and privacy", "/account/memory"]] },
  { title: "Help", links: [["Shipping", "/shipping-policy"], ["Returns", "/return-policy"], ["Contact", "/contact"]] },
  { title: "Company", links: [["About", "/about"], ["Privacy policy", "/privacy-policy"], ["Terms", "/terms"]] },
] as const;

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-paper">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <p className="font-serif text-2xl">FitLoom</p>
          <p className="mt-3 max-w-xs text-sm text-muted">Fashion that learns from what actually fits. You control what it remembers.</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-sans text-sm font-semibold">{c.title}</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {c.links.map(([l, h]) => <li key={h}><Link href={h} className="hover:text-ink">{l}</Link></li>)}
            </ul>
          </nav>
        ))}
      </Container>
      <Container className="border-t border-line py-5 text-xs text-muted">© 2026 FitLoom. Prices in INR, inclusive of taxes where shown.</Container>
    </footer>
  );
}
