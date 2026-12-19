import { getProductBySlug } from "@/server/catalogue";
import { apiError, jsonError } from "@/server/http";

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const p = await getProductBySlug(params.slug);
    return p ? Response.json(p, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }) : jsonError(404, "Product not found");
  } catch (e) { return apiError(e); }
}
