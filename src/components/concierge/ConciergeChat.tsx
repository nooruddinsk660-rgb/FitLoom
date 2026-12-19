"use client";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "@/components/shop/ProductCard";
import type { ConciergeResponse } from "@/server/concierge";

type Msg = { id: number; role: "user" | "assistant"; content: string; products?: ConciergeResponse["products"]; memory?: ConciergeResponse["memory"]; error?: boolean };
export const SUGGESTIONS = ["A formal shirt for office under 1,500 rupees", "Something breathable in linen or cotton for hot weather", "Which shirts will fit me best?"];

const memoryNote = (m?: ConciergeResponse["memory"]) =>
  !m ? null : m.recall === "unavailable" ? "Your shopping memory was unavailable, so this answer does not use it."
  : m.saved === "failed" ? "This chat could not be saved to your memory." : m.recall === "checked" ? "Your shopping memory was checked." : null;

export function ConciergeChat() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const next = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, pending]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    const history = msgs.filter((m) => !m.error).slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((x) => [...x, { id: next.current++, role: "user", content: message }]);
    setInput(""); setPending(true);
    try {
      const res = await fetch("/api/concierge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, history }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong.");
      setMsgs((x) => [...x, { id: next.current++, role: "assistant", content: data.reply, products: data.products, memory: data.memory }]);
    } catch (e) {
      setMsgs((x) => [...x, { id: next.current++, role: "assistant", error: true, content: e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Network error. Check your connection and try again." }]);
    } finally { setPending(false); }
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(input); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } };

  return (
    <div>
      <div role="log" aria-live="polite" aria-label="Conversation" className="min-h-[18rem] divide-y divide-line border-y border-line">
        {msgs.length === 0 && (
          <div className="py-8">
            <p className="font-serif text-2xl">What are you shopping for?</p>
            <ul className="mt-4 space-y-2">
              {SUGGESTIONS.map((s) => <li key={s}><button type="button" onClick={() => void send(s)} className="text-left underline underline-offset-4">{s}</button></li>)}
            </ul>
          </div>
        )}
        {msgs.map((m) => (
          <article key={m.id} className="py-6">
            <p className="text-xs text-muted">{m.role === "user" ? "You" : "Concierge"}</p>
            <p className={m.role === "user" ? "mt-1 font-serif text-xl" : m.error ? "mt-1 text-danger" : "mt-1 max-w-prose whitespace-pre-line"}>{m.content}</p>
            {m.products && m.products.length > 0 && (
              <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {m.products.map(({ product, fit }) => (
                  <li key={product.id}>
                    <ProductCard p={product} />
                    <p className="mt-1 text-xs text-muted">{fit ? `Suggested size ${fit.size}, ${fit.confidence} confidence` : "Add measurements for a size suggestion"}</p>
                  </li>
                ))}
              </ul>
            )}
            {memoryNote(m.memory) && <p className="mt-3 text-xs text-muted">{memoryNote(m.memory)}</p>}
          </article>
        ))}
        {pending && <p className="py-6 text-sm text-muted" aria-busy="true">Looking through the catalogue.</p>}
        <div ref={end} />
      </div>

      <form onSubmit={onSubmit} className="mt-6">
        <label htmlFor="msg" className="sr-only">Message the concierge</label>
        <textarea id="msg" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} rows={2} maxLength={1000}
          placeholder="Describe what you need, in your own words" className="w-full resize-none border border-line bg-paper p-3 outline-none focus:border-ink" />
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending || !input.trim()}>{pending ? "Thinking" : "Send"}</Button>
          {msgs.length > 0 && <button type="button" onClick={() => setMsgs([])} className="text-sm underline underline-offset-4">Start a new chat</button>}
          <span className="text-xs text-muted">Enter to send, Shift and Enter for a new line.</span>
        </div>
      </form>
    </div>
  );
}
