import { z } from "zod";
import { setConsent } from "@/server/fit-passport";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin } from "@/server/http";

export async function PUT(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    const { enabled } = z.object({ enabled: z.boolean() }).parse(await req.json());
    await setConsent(userId, enabled);
    return Response.json({ enabled });
  } catch (e) { return apiError(e); }
}
