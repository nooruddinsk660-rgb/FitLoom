import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/ProductForm";
import { listSellers } from "@/server/admin-read";

export const metadata: Metadata = { title: "New product" };
export default async function NewProduct() {
  return <div className="max-w-4xl"><h1 className="text-4xl">New product</h1><div className="mt-8"><ProductForm mode="new" initial={null} sellers={await listSellers()} /></div></div>;
}
