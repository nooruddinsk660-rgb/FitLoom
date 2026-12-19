"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/cn";

interface Props { productId: string; slug: string; variantId: string | null; signedIn: boolean; wishlisted: boolean }
const primary = "inline-flex h-12 flex-1 items-center justify-center bg-claret px-6 font-medium text-paper hover:bg-claret-dark disabled:opacity-50 disabled:pointer-events-none";
const secondary = "inline-flex h-12 items-center justify-center border border-ink px-5 hover:bg-ink hover:text-paper";

export function PurchaseActions({ productId, slug, variantId, signedIn, wishlisted }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [wished, setWished] = useState(wishlisted);
  const login = `/login?next=${encodeURIComponent(`/product/${slug}`)}`;

  if (!signedIn)
    return (
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={login} className={primary}>Sign in to add to bag</Link>
        <Link href={login} className={secondary}>Save to wishlist</Link>
      </div>
    );

  async function add() {
    if (!variantId) return;
    setPending(true); setMsg(null);
    try {
      const res = await fetch("/api/cart/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variantId, qty: 1 }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not add to your bag." }); return; }
      setMsg({ ok: true, text: "Added to your bag." }); router.refresh();
    } catch { setMsg({ ok: false, text: "Network error. Try again." }); } finally { setPending(false); }
  }

  async function toggleWish() {
    const next = !wished; setWished(next);
    const res = await fetch(`/api/wishlist/${productId}`, { method: next ? "PUT" : "DELETE" }).catch(() => null);
    if (!res?.ok) { setWished(!next); setMsg({ ok: false, text: "Could not update your wishlist." }); }
  }

  return (
    <div className="mt-8">
      <div className="flex gap-3">
        <button type="button" onClick={add} disabled={!variantId || pending} className={primary}>{pending ? "Adding" : variantId ? "Add to bag" : "Select a size"}</button>
        <button type="button" onClick={toggleWish} aria-pressed={wished} className={cn(secondary, wished && "bg-ink text-paper")}>{wished ? "Saved to wishlist" : "Save to wishlist"}</button>
      </div>
      <p role="status" className={cn("mt-3 text-sm", msg && !msg.ok ? "text-danger" : "text-muted")}>
        {msg?.text} {msg?.ok && <Link href="/cart" className="underline underline-offset-4">View bag</Link>}
      </p>
    </div>
  );
}
