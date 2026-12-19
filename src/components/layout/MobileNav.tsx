"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV } from "./nav";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <div className="md:hidden">
      <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu"
        onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center">
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-bone px-5 py-8">
          <ul className="space-y-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)}
                  className="block border-b border-line py-4 font-serif text-2xl">{n.label}</Link>
              </li>
            ))}
          </ul>
          <ul className="mt-8 space-y-3 text-muted">
            <li><Link href="/account" onClick={() => setOpen(false)}>Account</Link></li>
            <li><Link href="/wishlist" onClick={() => setOpen(false)}>Wishlist</Link></li>
            <li><Link href="/orders" onClick={() => setOpen(false)}>Orders</Link></li>
          </ul>
        </nav>
      )}
    </div>
  );
}
