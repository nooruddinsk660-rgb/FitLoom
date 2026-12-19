import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ADMIN_NAV } from "@/domain/admin/product";
import { requireAdminPage } from "@/server/admin-guard";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | FitLoom Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage();
  const path = headers().get("x-pathname") ?? "/admin";
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));
  return (
    <div className="min-h-screen md:grid md:grid-cols-[13rem_1fr]">
      <aside className="border-b border-line bg-paper md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Link href="/admin" className="font-serif text-2xl">FitLoom <span className="text-sm text-muted">Admin</span></Link>
          <Link href="/" className="text-xs underline underline-offset-4 md:mt-1 md:block">View storefront</Link>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3">
          {ADMIN_NAV.map(([label, href]) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={`block whitespace-nowrap px-3 py-2 text-sm ${active(href) ? "bg-claret text-paper" : "hover:bg-ink/5"}`}>{label}</Link>
          ))}
        </nav>
        <p className="hidden px-5 pt-6 text-xs text-muted md:block">Signed in as<br />{admin.email}</p>
      </aside>
      <div className="min-w-0 px-5 py-8 md:px-10">{children}</div>
    </div>
  );
}
