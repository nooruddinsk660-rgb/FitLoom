import { Geniffy } from "geniffy";

// One shared client per server process. Key is read from env only, never exposed to the browser.
const g = globalThis as unknown as { __geniffy?: Geniffy };
export function geniffy(): Geniffy {
  if (!process.env.GENIFFY_API_KEY) throw new Error("GENIFFY_API_KEY is not set");
  return (g.__geniffy ??= new Geniffy());
}
/** One isolated space per authenticated shopper. Never mix users. */
export const shopperSpace = (userId: string) => geniffy().space(`shopper_${userId}`);
