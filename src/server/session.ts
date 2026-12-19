import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_TTL, signSession, verifySession, type SessionClaims } from "./token";

export async function startSession(c: SessionClaims) {
  cookies().set(SESSION_COOKIE, await signSession(c), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_TTL });
}
export const endSession = () => cookies().delete(SESSION_COOKIE);
export const getSession = () => verifySession(cookies().get(SESSION_COOKIE)?.value);
