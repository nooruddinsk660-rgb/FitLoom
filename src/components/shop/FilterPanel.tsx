import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { CATEGORIES } from "@/domain/catalogue/categories";
import type { ListParams } from "@/domain/catalogue/query";

interface Facets { brands: string[]; sizes: string[]; colours: string[] }
const box = "h-4 w-4 accent-[#5E1A2B]";

function Group({ name, title, options, checked }: { name: string; title: string; options: string[]; checked: string[] }) {
  if (!options.length) return null;
  return (
    <fieldset className="border-t border-line pt-4">
      <legend className="float-left mb-3 w-full text-sm font-semibold">{title}</legend>
      <div className="clear-both flex flex-wrap gap-x-5 gap-y-2">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o} defaultChecked={checked.includes(o)} className={box} />{o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Form({ basePath, params, facets, showCategories }: { basePath: string; params: ListParams; facets: Facets; showCategories: boolean }) {
  return (
    <form action={basePath} method="get" className="space-y-5">
      {params.q && <input type="hidden" name="q" value={params.q} />}
      {params.sort !== "new" && <input type="hidden" name="sort" value={params.sort} />}
      {showCategories && (
        <nav aria-label="Categories" className="text-sm">
          <ul className="space-y-2">
            {CATEGORIES.map((c) => (
              <li key={c.slug}><Link href={`/category/${c.slug}`} className={params.category === c.slug ? "font-semibold underline underline-offset-4" : "hover:underline"}>{c.label}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <Group name="brand" title="Brand" options={facets.brands} checked={params.brand} />
      <Group name="size" title="Size in stock" options={facets.sizes} checked={params.size} />
      <Group name="colour" title="Colour" options={facets.colours} checked={params.colour} />
      <fieldset className="border-t border-line pt-4">
        <legend className="mb-3 text-sm font-semibold">Price in rupees</legend>
        <div className="flex items-center gap-2">
          <input name="minPrice" type="number" min={0} inputMode="numeric" placeholder="Min" defaultValue={params.minPrice} aria-label="Minimum price" className="h-10 w-24 border border-line bg-paper px-2" />
          <span className="text-muted">to</span>
          <input name="maxPrice" type="number" min={0} inputMode="numeric" placeholder="Max" defaultValue={params.maxPrice} aria-label="Maximum price" className="h-10 w-24 border border-line bg-paper px-2" />
        </div>
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit">Apply filters</Button>
        <Link href={params.q ? `${basePath}?q=${encodeURIComponent(params.q)}` : basePath} className="text-sm underline underline-offset-4">Clear</Link>
      </div>
    </form>
  );
}

export function FilterPanel(props: { basePath: string; params: ListParams; facets: Facets; showCategories: boolean }) {
  return (
    <>
      <details className="border border-line bg-paper p-4 md:hidden">
        <summary className="cursor-pointer text-sm font-semibold">Filters</summary>
        <div className="mt-4"><Form {...props} /></div>
      </details>
      <div className="hidden md:block"><Form {...props} /></div>
    </>
  );
}
