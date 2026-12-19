"use client";
import Link from "next/link";
import { useState } from "react";
import { ProductCard } from "@/components/shop/ProductCard";
import type { PublicProduct } from "@/domain/catalogue/mappers";

export function WishlistGrid({ initial }: { initial: PublicProduct[] }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function remove(p: PublicProduct) {
    setError(null);
    const res = await fetch(`/api/wishlist/${p.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setItems((x) => x.filter((y) => y.id !== p.id)); else setError("Could not remove that item.");
  }

  if (items.length === 0)
    return (
      <div className="border border-line bg-paper p-8">
        <p className="font-serif text-3xl">Nothing saved yet.</p>
        <p className="mt-2 text-muted">Tap Save to wishlist on any product to keep it here.</p>
        <Link href="/shop" className="mt-4 inline-block underline underline-offset-4">Browse the collection</Link>
      </div>
    );
  return (
    <>
      <p role="alert" className="mb-4 text-sm text-danger">{error}</p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
        {items.map((p) => (
          <li key={p.id}>
            <ProductCard p={p} heading="h2" />
            <button type="button" onClick={() => remove(p)} aria-label={`Remove ${p.name} from wishlist`} className="mt-2 text-sm underline underline-offset-4">Remove</button>
          </li>
        ))}
      </ul>
    </>
  );
}
