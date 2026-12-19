import { ZodError } from "zod";

export const jsonError = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });

/** State-changing requests must come from our own origin (CSRF defence on top of SameSite=Lax). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) throw jsonError(403, "Cross-origin request blocked");
}

const hits = new Map<string, number[]>();
/** In-memory sliding window. Fine for one instance; use Redis when you scale out. */
export function rateLimit(key: string, max: number, windowMs = 15 * 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw jsonError(429, "Too many attempts. Try again in a few minutes.");
  hits.set(key, [...recent, now]);
}
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/** Next.js signals redirects, 404s and "this route is dynamic" by throwing. Swallowing them breaks routing, so they pass through. */
const NEXT_CONTROL_FLOW = /^(DYNAMIC_SERVER_USAGE|NEXT_REDIRECT|NEXT_NOT_FOUND|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;
const isNextControlFlow = (e: unknown) => typeof (e as { digest?: unknown } | null)?.digest === "string" && NEXT_CONTROL_FLOW.test((e as { digest: string }).digest);

export function apiError(e: unknown): Response {
  if (e instanceof Response) return e;
  if (isNextControlFlow(e)) throw e;
  if (e instanceof ZodError) {
    const issue = e.issues[0];
    const field = issue?.path.length ? issue.path.join(".") : undefined;
    // zod's bare "Required" tells a shopper nothing: name the field.
    const error = issue?.message === "Required" && field ? `${field} is required.` : issue?.message ?? "Invalid input";
    return new Response(JSON.stringify({ error, ...(field ? { field } : {}) }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  console.error("api error", e);
  return jsonError(500, "Something went wrong. Please try again.");
}
