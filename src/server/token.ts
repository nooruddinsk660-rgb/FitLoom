// Edge-safe (used by middleware): only `jose`, no Node or Next server imports.
import { SignJWT, jwtVerify } from "jose";

export interface SessionClaims { sub: string; role: "CUSTOMER" | "ADMIN"; email: string; name?: string }
export const SESSION_COOKIE = "fl_session";
export const SESSION_TTL = 60 * 60 * 24 * 7;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to 32+ characters");
  return new TextEncoder().encode(s);
}

export async function signSession(c: SessionClaims): Promise<string> {
  return new SignJWT({ role: c.role, email: c.email, name: c.name })
    .setProtectedHeader({ alg: "HS256" }).setSubject(c.sub).setIssuedAt()
    .setExpirationTime(`${SESSION_TTL}s`).sign(secret());
}

/** Returns null for missing, tampered, expired or malformed tokens. Never throws. */
export async function verifySession(token?: string | null): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.email !== "string") return null;
    return { sub: payload.sub, email: payload.email, role: payload.role === "ADMIN" ? "ADMIN" : "CUSTOMER",
      name: typeof payload.name === "string" ? payload.name : undefined };
  } catch { return null; }
}
