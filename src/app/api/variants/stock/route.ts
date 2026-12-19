import { z } from "zod";
import { getStockStatus } from "@/server/catalogue";
import { apiError } from "@/server/http";

const Ids = z.string().min(1).transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().max(40)).min(1).max(50));

export async function GET(req: Request) {
  try {
    const ids = Ids.parse(new URL(req.url).searchParams.get("ids") ?? "");
    return Response.json(await getStockStatus(ids), { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return apiError(e); }
}
