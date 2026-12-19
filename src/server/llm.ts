/** Provider abstraction. No key => explicit error, never a fake answer. */
export interface LlmProvider { generate(system: string, user: string, opts?: { json?: boolean }): Promise<string> }
export class AiNotConfigured extends Error { constructor() { super("AI provider not configured: set GEMINI_API_KEY"); } }
export class AiUpstreamError extends Error {}

export function getLlm(): LlmProvider {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiNotConfigured();
  return {
    async generate(system, user, opts) {
      let res: Response;
      try {
        res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent", {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, signal: AbortSignal.timeout(25_000),
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { temperature: 0.3, ...(opts?.json && { responseMimeType: "application/json" }) } }) });
      } catch { throw new AiUpstreamError("AI request failed"); }
      if (!res.ok) throw new AiUpstreamError(`AI error ${res.status}`);
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    },
  };
}
