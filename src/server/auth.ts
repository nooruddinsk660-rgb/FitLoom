import { db } from "@/lib/db";
import { jsonError } from "./http";
import { SESSION_COOKIE, verifySession, type SessionClaims } from "./token";

async function sessionFromRequest(req: Request): Promise<SessionClaims | null> {
  const raw = req.headers.get("cookie") ?? "";
  const token = raw.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  return verifySession(token);
}

/** Identity always comes from the signed cookie, never from a client-supplied id. */
export async function requireUserId(req: Request): Promise<string> {
  const s = await sessionFromRequest(req);
  if (!s) throw jsonError(401, "Please sign in.");
  return s.sub;
}
export async function requireAdmin(req: Request): Promise<SessionClaims> {
  const s = await sessionFromRequest(req);
  if (!s) throw jsonError(401, "Please sign in.");
  if (s.role !== "ADMIN") throw jsonError(403, "Not allowed.");
  // The cookie can outlive a demotion, so the database has the final word.
  const u = await db.user.findUnique({ where: { id: s.sub }, select: { role: true } });
  if (u?.role !== "ADMIN") throw jsonError(403, "Not allowed.");
  return s;
}
