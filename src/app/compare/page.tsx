import type { Metadata } from "next";
import Link from "next/link";
import { CompareTable } from "@/components/compare/CompareTable";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { MAX_COMPARE, compareHref, parseCompare } from "@/domain/compare/engine";
import { parseListParams } from "@/domain/catalogue/query";
import { listProducts } from "@/server/catalogue";
import { buildComparison } from "@/server/compare";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Compare" };
export const dynamic = "force-dynamic";
type SP = { p?: string; add?: string };

export default async function ComparePage({ searchParams }: { searchParams: SP }) {
  const slugs = parseCompare(searchParams.p, searchParams.add);
  const session = await getSession();
  const [c, options] = await Promise.all([
    slugs.length ? buildComparison(slugs, session?.sub ?? null) : null,
    listProducts(parseListParams(new URLSearchParams({ pageSize: "48" }))),
  ]);
  const chosen = c?.products.map((p) => p.slug) ?? [];
  const choices = options.items.filter((p) => !chosen.includes(p.slug));
  return (
    <Container className="py-12 md:py-16">
      <h1 className="text-4xl md:text-5xl">Compare</h1>
      <p className="mt-3 max-w-prose text-muted">Up to {MAX_COMPARE} products side by side, on live prices and stock, your own fit data and verified reviews.</p>
      {c && c.missing.length > 0 && <p role="status" className="mt-4 text-sm text-danger">We could not find: {c.missing.join(", ")}. Those were skipped.</p>}

      {chosen.length < MAX_COMPARE ? (
        <form action="/compare" method="get" className="mt-8 flex max-w-xl flex-wrap items-end gap-3">
          <input type="hidden" name="p" value={chosen.join(",")} />
          <label className="flex-1 text-sm">Add a product
            <select name="add" required defaultValue="" className="mt-1 h-11 w-full border border-line bg-paper px-3">
              <option value="" disabled>Choose a product</option>
              {choices.map((p) => <option key={p.id} value={p.slug}>{p.brand}, {p.name}</option>)}
            </select>
          </label>
          <Button type="submit">Add</Button>
        </form>
      ) : <p className="mt-6 text-sm text-muted">You are comparing the maximum of {MAX_COMPARE}. Remove one to add another.</p>}

      <div className="mt-10">
        {c && c.products.length > 0 ? <CompareTable c={c} /> : (
          <div className="border border-line bg-paper p-8">
            <p className="font-serif text-3xl">Pick at least two products.</p>
            <p className="mt-2 text-muted">Add a product above, or open any product page and choose Compare with similar.</p>
            <Link href="/shop" className="mt-4 inline-block underline underline-offset-4">Browse the collection</Link>
          </div>
        )}
      </div>
      {c && c.products.length === 1 && <p className="mt-6 text-sm text-muted">Add one more product to see a comparison. <Link className="underline underline-offset-4" href={compareHref(chosen)}>Share this list</Link></p>}
    </Container>
  );
}
