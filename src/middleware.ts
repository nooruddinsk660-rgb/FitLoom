import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/server/token";

const PROTECTED = ["/cart", "/concierge", "/account", "/orders", "/fit-passport", "/checkout", "/wishlist", "/order-confirmation"];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // Overwritten on every request, so a browser can never forge it. The root layout uses it to hide storefront chrome in /admin.
  const headers = new Headers(req.headers); headers.set("x-pathname", pathname);
  const next = () => NextResponse.next({ request: { headers } });
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  if (!admin && !PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return next();
  const s = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!s) {
    const url = req.nextUrl.clone();
    url.pathname = "/login"; url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if (admin && s.role !== "ADMIN") return NextResponse.redirect(new URL("/", req.url));
  return next();
}
// API routes enforce auth themselves (requireUserId / requireAdmin).
export const config = { matcher: ["/((?!api|_next|favicon.ico).*)"] };
