"use client";
import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CATEGORIES } from "@/domain/catalogue/categories";
import type { ListParams } from "@/domain/catalogue/query";

interface Facets { brands: string[]; sizes: string[]; colours: string[] }
const box = "h-4 w-4 accent-[#5E1A2B]";

function Group({
  name,
  title,
  options,
  checked,
  onToggle,
}: {
  name: string;
  title: string;
  options: string[];
  checked: string[];
  onToggle: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  if (!options.length) return null;
  return (
    <fieldset className="border-t border-line pt-4">
      <legend className="float-left mb-3 w-full text-sm font-semibold">
        {title}
        {checked.length > 0 && <span className="ml-1.5 font-normal text-claret">({checked.length})</span>}
      </legend>
      <div className="clear-both flex flex-wrap gap-x-5 gap-y-2">
        {options.map((o) => (
          <label key={o} className="flex cursor-pointer items-center gap-2 text-sm hover:text-claret">
            <input type="checkbox" name={name} value={o} defaultChecked={checked.includes(o)} onChange={onToggle} className={box} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Form({ basePath, params, facets, showCategories }: { basePath: string; params: ListParams; facets: Facets; showCategories: boolean }) {
  const [updating, setUpdating] = useState(false);

  // Instant filter apply on checkbox change using native form requestSubmit (works with SSR & no router dependency).
  const onToggle = (e: ChangeEvent<HTMLInputElement>) => {
    const form = e.currentTarget.form;
    if (!form) return;
    setUpdating(true);
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.submit();
  };

  const activeCount = params.brand.length + params.size.length + params.colour.length + (params.minPrice != null ? 1 : 0) + (params.maxPrice != null ? 1 : 0);

  return (
    <form action={basePath} method="get" className="space-y-5" aria-busy={updating}>
      {params.q && <input type="hidden" name="q" value={params.q} />}
      {params.sort !== "new" && <input type="hidden" name="sort" value={params.sort} />}
      {showCategories && (
        <nav aria-label="Categories" className="text-sm">
          <ul className="space-y-2">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`} className={params.category === c.slug ? "font-semibold text-claret underline underline-offset-4" : "hover:text-claret hover:underline"}>
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Group name="brand" title="Brand" options={facets.brands} checked={params.brand} onToggle={onToggle} />
      <Group name="size" title="Size in stock" options={facets.sizes} checked={params.size} onToggle={onToggle} />
      <Group name="colour" title="Colour" options={facets.colours} checked={params.colour} onToggle={onToggle} />
      <fieldset className="border-t border-line pt-4">
        <legend className="mb-3 text-sm font-semibold">Price in rupees</legend>
        <div className="flex items-center gap-2">
          <input name="minPrice" type="number" min={0} inputMode="numeric" placeholder="Min" defaultValue={params.minPrice} aria-label="Minimum price" className="h-10 w-24 border border-line bg-paper px-2 outline-none focus:border-ink" />
          <span className="text-muted">to</span>
          <input name="maxPrice" type="number" min={0} inputMode="numeric" placeholder="Max" defaultValue={params.maxPrice} aria-label="Maximum price" className="h-10 w-24 border border-line bg-paper px-2 outline-none focus:border-ink" />
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit">{updating ? "Updating…" : "Apply filters"}</Button>
        {activeCount > 0 && (
          <Link href={params.q ? `${basePath}?q=${encodeURIComponent(params.q)}` : basePath} className="text-sm underline underline-offset-4">
            Clear ({activeCount})
          </Link>
        )}
      </div>
    </form>
  );
}

export function FilterPanel(props: { basePath: string; params: ListParams; facets: Facets; showCategories: boolean }) {
  const activeCount =
    props.params.brand.length +
    props.params.size.length +
    props.params.colour.length +
    (props.params.minPrice != null ? 1 : 0) +
    (props.params.maxPrice != null ? 1 : 0);
  return (
    <>
      <details className="border border-line bg-paper p-4 md:hidden">
        <summary className="cursor-pointer text-sm font-semibold">
          Filters{activeCount > 0 ? ` (${activeCount})` : ""}
        </summary>
        <div className="mt-4"><Form {...props} /></div>
      </details>
      <div className="hidden md:block"><Form {...props} /></div>
    </>
  );
}
