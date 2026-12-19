import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/shop/ProductCard";
import { CATEGORIES } from "@/domain/catalogue/categories";
import { parseListParams } from "@/domain/catalogue/query";
import { listProducts } from "@/server/catalogue";

export const dynamic = "force-dynamic";

const CATEGORY_PHOTOS: Record<string, { src: string; caption: string }> = {
  shirts: { src: "/images/products/terracotta-camp-shirt.jpg", caption: "Oxford, linen & handloom" },
  tshirts: { src: "/images/products/wine-merino-polo.jpg", caption: "Knits, tees & polos" },
  kurtas: { src: "/images/products/saffron-festive-kurta.jpg", caption: "Everyday to festive" },
  trousers: { src: "/images/products/charcoal-wool-trousers.jpg", caption: "Pleated & tailored" },
};

const PILLARS = [
  ["Real garment charts", "Every size shows exact chest, shoulder, length, and sleeve in cm."],
  ["Consented memory", "Your preferences live in your private Geniffy space — view, edit, or erase anytime."],
  ["Interactive fit tools", "3D size viewer, Fit Lens ease overlay, Memory Map, and Wardrobe Rail."],
];

const EXAMPLE = [
  ["Shirt A, size M", "Comfortable"],
  ["Shirt B, size M", "Tight at shoulders"],
  ["Shirt C, size L", "Sleeves a little long"],
];

const STEPS = [
  ["Shop with real charts", "Inspect garment measurements, colourways, and live stock before you buy."],
  ["Log what actually fit", "One tap records whether a piece was right, tight, or loose — feeding your memory."],
  ["Better picks every visit", "Transparent size suggestions with the exact evidence and target ease shown."],
];

export default async function Home() {
  const latest = (await listProducts(parseListParams(new URLSearchParams({ pageSize: "8" })))).items;

  return (
    <>
      {/* Editorial Hero */}
      <section className="border-b border-line bg-paper">
        <Container className="grid gap-12 py-12 md:grid-cols-[1.05fr_0.95fr] md:items-center md:py-20">
          <div>
            <p className="inline-flex items-center gap-2 border border-claret/25 bg-claret-tint px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-claret">
              Atelier Edition · 2026
            </p>
            <h1 className="mt-6 text-5xl font-normal tracking-tight text-ink md:text-7xl">
              Fashion that understands your <span className="italic text-claret">fit</span>.
            </h1>
            <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted">
              Memory-first Indian menswear built on real garment measurements, consented long-term memory, and honest visual sizing.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/shop" className="gap-2">Explore collection <ArrowRight size={16} aria-hidden="true" /></Button>
              <Button href="/fit-passport" variant="secondary">Build your Fit Passport</Button>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6 text-sm">
              <div><dt className="text-xs text-muted">Catalogue</dt><dd className="mt-0.5 font-serif text-2xl text-ink">18 pieces</dd></div>
              <div><dt className="text-xs text-muted">Tools</dt><dd className="mt-0.5 font-serif text-2xl text-ink">4 views</dd></div>
              <div><dt className="text-xs text-muted">Data control</dt><dd className="mt-0.5 font-serif text-2xl text-ink">100% yours</dd></div>
            </dl>
          </div>

          <div className="relative">
            <div className="overflow-hidden border border-line bg-bone">
              <img
                src="/images/hero-editorial.jpg"
                alt="Folded oxford shirt, indigo kurta, oxblood knit polo, and sand linen shirt arranged on a tailor's cutting table with measuring tape"
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
            <aside
              aria-label="Example of how FitLoom learns"
              className="mt-4 border border-ink bg-paper p-5 shadow-sm sm:absolute sm:-bottom-6 sm:-left-8 sm:mt-0 sm:max-w-[20rem]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-claret">How FitLoom learns</p>
              <dl className="mt-2.5 divide-y divide-line text-xs">
                {EXAMPLE.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="font-medium text-ink">{k}</dt>
                    <dd className="text-right text-muted">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2.5 border-t border-ink pt-2.5 font-serif text-base text-ink">Next shirt: start with L, check shoulders.</p>
              <p className="mt-1 text-[10px] text-muted">Illustrative example, not customer data.</p>
            </aside>
          </div>
        </Container>
      </section>

      {/* High-contrast Espresso Atelier Bar */}
      <section className="bg-ink text-paper">
        <Container className="grid gap-8 py-12 md:grid-cols-3 md:gap-12">
          {PILLARS.map(([title, desc]) => (
            <div key={title} className="border-l border-paper/25 pl-5">
              <h2 className="font-serif text-xl text-paper">{title}</h2>
              <p className="mt-1.5 text-sm text-paper/75">{desc}</p>
            </div>
          ))}
        </Container>
      </section>

      {/* Visual Category Cards */}
      <Container className="mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-claret">Curated edit</p>
            <h2 className="mt-1 text-3xl md:text-4xl">Shop by category</h2>
          </div>
          <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink underline underline-offset-4 hover:text-claret">
            Browse all 18 pieces <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {CATEGORIES.map((c) => {
            const media = CATEGORY_PHOTOS[c.slug];
            return (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`} className="group block border border-line bg-paper transition-colors hover:border-claret">
                  <div className="overflow-hidden bg-bone">
                    {media && (
                      <img
                        src={media.src}
                        alt={c.label}
                        loading="lazy"
                        className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-4">
                    <div>
                      <p className="font-serif text-xl text-ink group-hover:text-claret">{c.label}</p>
                      <p className="text-xs text-muted">{media?.caption}</p>
                    </div>
                    <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-claret" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>

      {/* Rich 8-product New Arrivals Grid */}
      {latest.length > 0 && (
        <Container className="mt-24">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-claret">In stock now</p>
              <h2 className="mt-1 text-3xl md:text-4xl">New arrivals</h2>
            </div>
            <Link href="/shop?sort=new" className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:text-claret">
              See all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
            {latest.map((p) => (
              <li key={p.id}><ProductCard p={p} /></li>
            ))}
          </ul>
        </Container>
      )}

      {/* How FitLoom Learns */}
      <Container className="mt-24">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-claret">Transparent intelligence</p>
        <h2 className="mt-1 text-3xl md:text-4xl">How FitLoom learns</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border border-line bg-paper p-7">
              <span className="font-serif text-4xl text-claret">0{i + 1}</span>
              <h3 className="mt-4 font-serif text-2xl">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </Container>

      {/* Dramatic Claret Concierge Callout */}
      <Container className="mt-24">
        <div className="relative overflow-hidden bg-claret px-7 py-14 text-paper md:flex md:items-center md:justify-between md:gap-10 md:px-14">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-paper/75">AI Shopping Concierge · Powered by Geniffy</p>
            <h2 className="mt-3 text-3xl text-paper md:text-5xl">Ask for what you need, in your own words.</h2>
            <p className="mt-4 text-paper/85">Reads live catalogue stock and your consented shopping memory — and tells you honestly whenever recall is unavailable.</p>
          </div>
          <div className="mt-8 flex shrink-0 flex-wrap gap-3 md:mt-0">
            <Link href="/concierge" className="inline-flex h-12 items-center gap-2 bg-paper px-7 font-medium text-ink transition-colors hover:bg-bone">
              Open the concierge <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/account/memory" className="inline-flex h-12 items-center border border-paper/45 px-6 font-medium text-paper transition-colors hover:border-paper hover:bg-paper/10">
              Memory map
            </Link>
          </div>
        </div>
      </Container>
    </>
  );
}
