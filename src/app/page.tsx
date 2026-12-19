import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/shop/ProductCard";
import { CATEGORIES } from "@/domain/catalogue/categories";
import { parseListParams } from "@/domain/catalogue/query";
import { listProducts } from "@/server/catalogue";

export const dynamic = "force-dynamic";

const EXAMPLE = [["Shirt A, size M", "Comfortable"], ["Shirt B, size M", "Tight at the shoulders"], ["Shirt C, size L", "Comfortable, sleeves a little long"]];
const STEPS = [
  ["Shop as usual", "Every product shows its real garment measurements and live stock."],
  ["Tell us how it fit", "After delivery, one tap records what worked and what did not."],
  ["Next time, it knows", "Size suggestions come from a transparent calculation over your history, with the evidence shown."],
];

export default async function Home() {
  const latest = (await listProducts(parseListParams(new URLSearchParams({ pageSize: "4" })))).items;
  return (
    <>
      <Container className="grid gap-14 py-16 md:grid-cols-[1.2fr_1fr] md:items-center md:py-28">
        <div>
          <h1 className="text-5xl md:text-7xl">Fashion that understands your fit.</h1>
          <p className="mt-6 max-w-prose text-lg text-muted">Discover styles that match your preferences, learn from every purchase and shop with confidence.</p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button href="/shop">Explore collection</Button>
            <Button href="/fit-passport" variant="secondary">Build your Fit Passport</Button>
          </div>
        </div>
        <aside aria-label="Example of how FitLoom learns" className="border border-ink bg-paper p-6">
          <h2 className="text-2xl">Three shirts, one history</h2>
          <dl className="mt-5 divide-y divide-line text-sm">
            {EXAMPLE.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="font-medium">{k}</dt><dd className="text-right text-muted">{v}</dd></div>)}
          </dl>
          <p className="mt-5 border-t border-ink pt-4 font-serif text-xl">Next shirt: start with L, then check the shoulders.</p>
          <p className="mt-3 text-xs text-muted">Illustrative example, not customer data.</p>
        </aside>
      </Container>

      <Container>
        <h2 className="text-3xl md:text-4xl">Shop by category</h2>
        <ul className="mt-8 border-b border-line">
          {CATEGORIES.map((c) => (
            <li key={c.slug} className="border-t border-line">
              <Link href={`/category/${c.slug}`} className="flex items-baseline justify-between py-5 font-serif text-3xl hover:text-claret md:text-4xl">
                {c.label}<span className="font-sans text-sm text-muted">View all</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      {latest.length > 0 && (
        <Container className="mt-24">
          <div className="flex items-baseline justify-between"><h2 className="text-3xl md:text-4xl">New arrivals</h2><Link href="/shop?sort=new" className="text-sm underline underline-offset-4">See all</Link></div>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{latest.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}</ul>
        </Container>
      )}

      <Container className="mt-24">
        <h2 className="text-3xl md:text-4xl">How FitLoom learns</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border-t border-ink pt-4">
              <span className="font-serif text-2xl text-claret">{i + 1}</span>
              <h3 className="mt-2 font-serif text-2xl">{t}</h3>
              <p className="mt-2 text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-prose text-muted">Your memory belongs to you: review it, correct it, export it or erase it whenever you like.</p>
      </Container>

      <Container className="mt-24">
        <div className="bg-claret px-6 py-12 text-paper md:px-12">
          <h2 className="max-w-xl text-3xl md:text-4xl">Ask for what you need, in your own words.</h2>
          <p className="mt-4 max-w-prose opacity-90">The shopping concierge reads live catalogue data and your saved preferences, and tells you when it does not know.</p>
          <Link href="/concierge" className="mt-8 inline-flex h-11 items-center bg-paper px-6 font-medium text-ink">Open the concierge</Link>
        </div>
      </Container>
    </>
  );
}
