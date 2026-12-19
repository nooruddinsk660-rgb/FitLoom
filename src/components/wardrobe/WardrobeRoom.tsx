"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { colourHex, readableOn } from "@/lib/colours";
import { filterWardrobe, OUTCOME_LABEL, WARDROBE_TABS, type WardrobeItem, type WardrobeTab, type WardrobeView } from "@/domain/wardrobe/model";

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(iso));

const KIND_LABEL: Record<WardrobeItem["kind"], string> = {
  owned: "Owned",
  wishlist: "Saved in wishlist",
  history: "Fit history",
};

function Badge({ item }: { item: WardrobeItem }) {
  if (item.outcome) {
    const o = OUTCOME_LABEL[item.outcome];
    const cls =
      item.outcome === "too_tight"
        ? "border-claret bg-claret-tint text-claret"
        : item.outcome === "too_loose"
          ? "border-warn bg-paper text-warn"
          : "border-ink bg-paper text-ink";
    return (
      <span className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-medium ${cls}`}>
        <span aria-hidden="true">{o.symbol}</span>
        {o.label}
      </span>
    );
  }
  if (item.kind === "wishlist") {
    return (
      <span className="inline-flex items-center border border-line bg-paper px-2 py-0.5 text-[11px] text-muted">
        {item.inStock === false ? "Saved · Sold out" : "Saved"}
      </span>
    );
  }
  return <span className="inline-flex items-center border border-line bg-paper px-2 py-0.5 text-[11px] text-muted">Owned</span>;
}

/**
 * Pattern-block Wardrobe Room (S3).
 * Displays the shopper's real owned items, wishlist saves, and standalone fit history on an editorial garment rail.
 * Zero invented garments or fit outcomes; an empty wardrobe shows an empty rail.
 */
export function WardrobeRoom({ data }: { data: WardrobeView }) {
  const [tab, setTab] = useState<WardrobeTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(() => filterWardrobe(data.items, tab), [data.items, tab]);
  const selected = useMemo(() => visible.find((i) => i.id === selectedId) ?? null, [visible, selectedId]);

  const countOf = (t: WardrobeTab) =>
    t === "all" ? data.summary.total : t === "owned" ? data.summary.owned : t === "wishlist" ? data.summary.wishlist : data.summary.history;

  return (
    <div>
      {/* Real summary counters */}
      <dl className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
        <div className="bg-paper p-4">
          <dt className="text-xs text-muted">On the rail</dt>
          <dd className="mt-1 font-serif text-2xl">{data.summary.total}</dd>
        </div>
        <div className="bg-paper p-4">
          <dt className="text-xs text-muted">Owned</dt>
          <dd className="mt-1 font-serif text-2xl">{data.summary.owned}</dd>
        </div>
        <div className="bg-paper p-4">
          <dt className="text-xs text-muted">Saved</dt>
          <dd className="mt-1 font-serif text-2xl">{data.summary.wishlist}</dd>
        </div>
        <div className="bg-paper p-4">
          <dt className="text-xs text-muted">Fits well noted</dt>
          <dd className="mt-1 font-serif text-2xl">{data.summary.kept}</dd>
        </div>
      </dl>

      {/* Filter tabs */}
      <div role="tablist" aria-label="Wardrobe sections" className="mt-8 flex flex-wrap gap-2">
        {WARDROBE_TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => { setTab(t.id); setSelectedId(null); }}
            className={cn(
              "border px-3 py-2 text-sm transition-colors duration-150",
              tab === t.id ? "border-claret bg-claret text-paper" : "border-line bg-paper hover:border-ink"
            )}
          >
            {t.label} ({countOf(t.id)})
          </button>
        ))}
      </div>

      {/* Editorial garment rail */}
      <div className="relative mt-6 border border-line bg-bone px-4 pb-6 pt-8 sm:px-6">
        {/* Hairline metal/ink garment rail rod */}
        <div aria-hidden="true" className="absolute left-4 right-4 top-5 h-0.5 bg-ink/60 sm:left-6 sm:right-6" />

        {visible.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-serif text-2xl">Your rail is empty{tab !== "all" ? " here" : ""}.</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Pieces appear automatically when you save items to your wishlist, complete an order, or record past purchases in your Fit Passport.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">
              <Link href="/shop" className="underline underline-offset-4">Browse the collection</Link>
              <Link href="/fit-passport" className="underline underline-offset-4">Open Fit Passport</Link>
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((item) => {
              const isSel = selected?.id === item.id;
              const bg = item.colour ? colourHex(item.colour) : "#DCD5C7";
              return (
                <li key={item.id} className="relative flex flex-col items-center">
                  {/* Minimalist hanger hook & stem attached to the rail */}
                  <span aria-hidden="true" className="-mt-3 mb-2 h-4 w-px bg-ink/50" />
                  <button
                    type="button"
                    aria-pressed={isSel}
                    onClick={() => setSelectedId((cur) => (cur === item.id ? null : item.id))}
                    className={cn(
                      "group w-full border bg-paper text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-claret",
                      isSel ? "border-claret ring-1 ring-claret" : "border-line hover:border-ink"
                    )}
                  >
                    <div className="overflow-hidden border-b border-line bg-bone">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: bg }}
                          className={cn(
                            "flex aspect-[4/5] w-full flex-col justify-end p-3",
                            readableOn(bg) === "paper" ? "text-paper" : "text-ink"
                          )}
                        >
                          <span className="font-serif text-lg leading-tight">{item.brand}</span>
                          {item.size && <span className="text-xs">Size {item.size}</span>}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 p-3">
                      <p className="text-xs text-muted">{item.brand}</p>
                      <p className="font-serif text-base leading-snug">{item.name}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {item.size && <span className="text-xs text-muted">Size {item.size}</span>}
                        <Badge item={item} />
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Accessible detail inspector */}
      {selected && (
        <article aria-label="Selected wardrobe piece" className="mt-5 border border-ink bg-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-xs uppercase tracking-wide text-muted">
              {KIND_LABEL[selected.kind]}
              {selected.when ? ` · ${formatDate(selected.when)}` : ""}
            </p>
            <button type="button" onClick={() => setSelectedId(null)} className="text-xs underline underline-offset-4">
              Close
            </button>
          </div>
          <h2 className="mt-2 font-serif text-2xl">{selected.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {selected.brand}
            {selected.size ? ` · Size ${selected.size}` : ""}
            {selected.colour ? ` · ${selected.colour}` : ""}
          </p>
          <div className="mt-3"><Badge item={selected} /></div>
          {selected.note && <p className="mt-3 border-l-2 border-claret pl-3 text-sm text-muted">&ldquo;{selected.note}&rdquo;</p>}
          <div className="mt-5 flex flex-wrap gap-5 text-sm">
            <Link href={selected.href} className="underline underline-offset-4">
              {selected.kind === "history" ? "Edit in Fit Passport" : "View piece"}
            </Link>
            {selected.orderId && (
              <Link href={`/orders/${selected.orderId}`} className="underline underline-offset-4">
                View order &amp; feedback
              </Link>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
