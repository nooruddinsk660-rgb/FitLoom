import Link from "next/link";
import { withParams } from "@/lib/url";

export function Pagination({ basePath, sp, page, totalPages }: { basePath: string; sp: URLSearchParams; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const href = (n: number) => withParams(basePath, sp, { page: n > 1 ? String(n) : undefined });
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-between border-t border-line pt-6 text-sm">
      {page > 1 ? <Link href={href(page - 1)} rel="prev" className="underline underline-offset-4">Previous</Link> : <span />}
      <span className="text-muted">Page {page} of {totalPages}</span>
      {page < totalPages ? <Link href={href(page + 1)} rel="next" className="underline underline-offset-4">Next</Link> : <span />}
    </nav>
  );
}
