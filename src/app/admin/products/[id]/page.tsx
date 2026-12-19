import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { getAdminProduct, listSellers } from "@/server/admin-read";

export const metadata: Metadata = { title: "Edit product" };
export default async function EditProduct({ params }: { params: { id: string } }) {
  const [p, sellers] = await Promise.all([getAdminProduct(params.id), listSellers()]);
  if (!p) notFound();
  return (
    <div className="max-w-4xl">
      <Link href="/admin/products" className="text-sm underline underline-offset-4">All products</Link>
      <h1 className="mt-4 text-4xl">{p.values.name}</h1>
      {p.isDemo && <p className="mt-2 text-sm text-muted">This is a demo product from the seed data.</p>}
      <div className="mt-8"><ProductForm mode="edit" id={p.id} initial={p.values} archivedVariants={p.archivedVariants} sellers={sellers} /></div>
    </div>
  );
}
