import { ProfileInput } from "@/domain/fit-passport/model";
import { getConsent, getProfile, listHistory, saveProfile } from "@/server/fit-passport";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function GET(req: Request) {
  try {
    const userId = await requireUserId(req);
    const [profile, history, consent] = await Promise.all([getProfile(userId), listHistory(userId), getConsent(userId)]);
    return Response.json({ profile, history, personalisationConsent: consent }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return apiError(e); }
}

export async function PUT(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`fp:${userId}`, 60, 60_000);
    return Response.json(await saveProfile(userId, ProfileInput.parse(await req.json())));
  } catch (e) { return apiError(e); }
}
