import { db } from "@/lib/db";
import { SignupSchema } from "@/lib/validation-auth";
import { apiError, assertSameOrigin, clientIp, rateLimit } from "@/server/http";
import { hashPassword } from "@/server/password";
import { startSession } from "@/server/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`signup:${clientIp(req)}`, 10);
    const d = SignupSchema.parse(await req.json());
    const email = d.email.toLowerCase();
    if (await db.user.findUnique({ where: { email } })) return Response.json({ error: "An account with this email already exists." }, { status: 409 });
    const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const user = await db.user.create({ data: { email, name: d.name, passwordHash: await hashPassword(d.password),
      role: admins.includes(email) ? "ADMIN" : "CUSTOMER", personalisationConsent: d.personalisationConsent } });
    await startSession({ sub: user.id, role: user.role, email: user.email, name: user.name ?? undefined });
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) { return apiError(e); }
}
