import { z } from "zod";

export const SORTS = ["new", "price_asc", "price_desc"] as const;
const csv = z.string().optional().transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10) : []));

export const ListParams = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().regex(/^[a-z0-9-]+$/, "Invalid category").optional(),
  brand: csv, size: csv, colour: csv,
  minPrice: z.coerce.number().int().min(0).optional(), // rupees in the URL
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(SORTS).default("new"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
}).refine((p) => p.minPrice == null || p.maxPrice == null || p.minPrice <= p.maxPrice, { message: "minPrice cannot exceed maxPrice" });
export type ListParams = z.infer<typeof ListParams>;

const LIST_KEYS = new Set(["brand", "size", "colour"]);
/** Empty values (`?q=`) count as absent. Repeated list keys (checkbox forms: brand=A&brand=B) are merged. */
export function parseListParams(sp: URLSearchParams): ListParams {
  const merged: Record<string, string> = {};
  for (const [k, v] of sp.entries()) {
    if (v === "") continue;
    merged[k] = LIST_KEYS.has(k) && k in merged ? `${merged[k]},${v}` : v;
  }
  return ListParams.parse(merged);
}

export function buildWhere(p: ListParams): Record<string, unknown> {
  const where: Record<string, unknown> = { status: "ACTIVE" };
  if (p.category) where.category = p.category;
  if (p.brand.length) where.brand = { in: p.brand };
  if (p.minPrice != null || p.maxPrice != null)
    where.pricePaise = { ...(p.minPrice != null && { gte: p.minPrice * 100 }), ...(p.maxPrice != null && { lte: p.maxPrice * 100 }) };
  if (p.size.length || p.colour.length) // a single variant must satisfy every chosen filter and be in stock
    where.variants = { some: { status: "ACTIVE", stock: { gt: 0 },
      ...(p.size.length && { size: { in: p.size } }), ...(p.colour.length && { colour: { in: p.colour } }) } };
  if (p.q) where.OR = ["name", "brand", "description", "fabric"].map((f) => ({ [f]: { contains: p.q, mode: "insensitive" } }));
  return where;
}

export const buildOrderBy = (sort: ListParams["sort"]) =>
  sort === "price_asc" ? [{ pricePaise: "asc" }, { id: "asc" }]
  : sort === "price_desc" ? [{ pricePaise: "desc" }, { id: "asc" }]
  : [{ createdAt: "desc" }, { id: "desc" }];
