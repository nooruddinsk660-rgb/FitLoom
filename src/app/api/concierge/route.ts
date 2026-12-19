import { z } from "zod";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, jsonError, rateLimit } from "@/server/http";
import { converse } from "@/server/concierge";
import { defaultDeps } from "@/server/concierge-deps";
import { AiNotConfigured, AiUpstreamError } from "@/server/llm";

const Body = z.object({
  message: z.string().trim().min(1, "Type a message.").max(1000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(1500) })).max(6).default([]),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`concierge:${userId}`, 20, 60_000);
    const input = Body.parse(await req.json());
    try {
      return Response.json(await converse(defaultDeps(userId), input), { headers: { "Cache-Control": "private, no-store" } });
    } catch (e) {
      if (e instanceof AiNotConfigured) return jsonError(503, "The AI concierge is not set up on this server yet. Browsing and size suggestions still work.");
      if (e instanceof AiUpstreamError) return jsonError(502, "The assistant is unavailable right now. Please try again in a moment.");
      throw e;
    }
  } catch (e) { return apiError(e); }
}
