import { apiError, jsonError } from "./http";
import type { ControlsDeps } from "./memory-controls";
import { geniffyPort, isMemoryServiceError } from "./memory-port";
import { PrismaControlsStore } from "./memory-store";

export const memoryDeps = (): ControlsDeps => ({ port: geniffyPort, store: new PrismaControlsStore(), now: () => new Date() });

/** Memory service failures become a clear 502 and the request id is logged for support. */
export function memoryRouteError(e: unknown): Response {
  if (isMemoryServiceError(e)) { console.error("memory service error", e.requestId, e.message); return jsonError(502, "Your shopping memory is unavailable right now. Please try again in a moment."); }
  if (e instanceof Error && e.message === "GENIFFY_API_KEY is not set") return jsonError(503, "Shopping memory is not set up on this server yet.");
  return apiError(e);
}
