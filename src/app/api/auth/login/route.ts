import { db } from "@/lib/db";
import { LoginSchema } from "@/lib/validation-auth";
import { apiError, assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/http";
import { burnPasswordCheck, verifyPassword } from "@/server/password";
import { startSession } from "@/server/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { email, password } = LoginSchema.parse(await req.json());
    const e = email.toLowerCase();
    rateLimit(`login:${clientIp(req)}:${e}`, 5);
    const user = await db.user.findUnique({ where: { email: e } });
    const ok = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : (await burnPasswordCheck(password), false);
    if (!user || !ok) return jsonError(401, "Email or password is incorrect.");
    await startSession({ sub: user.id, role: user.role, email: user.email, name: user.name ?? undefined });
    return Response.json({ ok: true });
  } catch (err) { return apiError(err); }
}
