import { parseListParams } from "@/domain/catalogue/query";
import { listProducts } from "@/server/catalogue";
import { apiError } from "@/server/http";

export async function GET(req: Request) {
  try {
    const data = await listProducts(parseListParams(new URL(req.url).searchParams));
    return Response.json(data, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (e) { return apiError(e); }
}
