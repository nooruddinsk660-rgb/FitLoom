"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { KINDS, KIND_LABEL, formatWhen, type MemoryItem, type MemoryKind, type MemoryPageView } from "@/domain/memory-controls/model";

type Detail = { loading: true } | { loading: false; quote: string | null; history: MemoryItem[]; error?: string };
const STATUS_NOTE: Record<string, string> = { clash: "Disagrees with another memory" };

export function MemoryList({ initial }: { initial: MemoryPageView | null }) {
  const [page, setPage] = useState<MemoryPageView | null>(initial);
  const [kind, setKind] = useState<MemoryKind>("all");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [detail, setDetail] = useState<Record<number, Detail | undefined>>({});
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  async function fetchPage(k: MemoryKind, cursor: number, append: boolean) {
    setLoading(true); setMsg(null);
    try {
      const res = await fetch(`/api/memory/items?kind=${k}&cursor=${cursor}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not load your memories." }); return; }
      setKind(k); setPage((p) => (append && p ? { ...data, items: [...p.items, ...data.items] } : data));
    } catch { setMsg({ ok: false, text: "Network error. Try again." }); } finally { setLoading(false); }
  }

  async function toggleSource(id: number) {
    if (detail[id]) { setDetail((d) => ({ ...d, [id]: undefined })); return; }
    setDetail((d) => ({ ...d, [id]: { loading: true } }));
    const res = await fetch(`/api/memory/items/${id}`).catch(() => null);
    const data = await res?.json().catch(() => null);
    setDetail((d) => ({ ...d, [id]: res?.ok ? { loading: false, quote: data?.memory?.quote ?? null, history: data?.history ?? [] } : { loading: false, quote: null, history: [], error: data?.error ?? "Could not load the source." } }));
  }

  async function saveCorrection() {
    if (!editing) return;
    setBusy(editing.id); setMsg(null);
    try {
      const res = await fetch(`/api/memory/items/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: editing.text }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save your correction." }); return; }
      const id = editing.id;
      setPage((p) => (p ? { ...p, items: p.items.filter((m) => m.id !== id), total: Math.max(0, p.total - 1) } : p)); setEditing(null);
      setMsg({ ok: true, text: "Corrected. The old memory will never be used again, and the right one appears here once it has been learned, usually within seconds." });
    } catch { setMsg({ ok: false, text: "Network error. Try again." }); } finally { setBusy(null); }
  }

  async function remove(m: MemoryItem) {
    if (!window.confirm("Forget this memory for good?")) return;
    setBusy(m.id); setMsg(null);
    const res = await fetch(`/api/memory/items/${m.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) { setPage((p) => (p ? { ...p, items: p.items.filter((x) => x.id !== m.id), total: Math.max(0, p.total - 1) } : p)); setMsg({ ok: true, text: "Forgotten." }); }
    else setMsg({ ok: false, text: "Could not remove that memory." });
    setBusy(null);
  }

  if (!page)
    return (
      <div className="border border-line bg-paper p-6">
        <p className="font-serif text-2xl">Your shopping memory is unavailable right now.</p>
        <p className="mt-2 text-sm text-muted">Everything else on this page still works. Your memories are safe and will be back shortly.</p>
        <Button variant="secondary" className="mt-4" disabled={loading} onClick={() => fetchPage("all", 0, false)}>{loading ? "Trying" : "Try again"}</Button>
        <p role="alert" className="mt-2 text-sm text-danger">{msg?.text}</p>
      </div>
    );

  return (
    <div>
      <div role="tablist" aria-label="Memory type" className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button key={k} role="tab" type="button" aria-selected={kind === k} onClick={() => fetchPage(k, 0, false)}
            className={`border px-3 py-2 text-sm ${kind === k ? "border-claret bg-claret text-paper" : "border-line bg-paper hover:border-ink"}`}>
            {KIND_LABEL[k]}{k !== "all" && page.counts[k] != null ? ` (${page.counts[k]})` : ""}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted" aria-live="polite">{page.total} {page.total === 1 ? "memory" : "memories"}</p>
      <p role="status" className={`mt-2 text-sm ${msg && !msg.ok ? "text-danger" : "text-muted"}`}>{msg?.text}</p>

      {page.items.length === 0 ? (
        <p className="mt-4 border border-line bg-paper p-6 text-sm text-muted">Nothing remembered here yet. Memories appear as you use your Fit Passport, talk to the concierge or give feedback on orders, if memory is on.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {page.items.map((m) => {
            const d = detail[m.id];
            return (
              <li key={m.id} id={`mem-${m.id}`} className="scroll-mt-24 py-4" aria-busy={busy === m.id}>
                {editing?.id === m.id ? (
                  <div>
                    <label htmlFor={`fix-${m.id}`} className="text-sm font-semibold">What is right instead?</label>
                    <textarea id={`fix-${m.id}`} value={editing.text} maxLength={2000} rows={3} onChange={(e) => setEditing({ id: m.id, text: e.target.value })} className="mt-2 w-full border border-line bg-paper p-3 outline-none focus:border-ink" />
                    <div className="mt-3 flex gap-3">
                      <Button type="button" disabled={busy === m.id || !editing.text.trim()} onClick={saveCorrection}>{busy === m.id ? "Saving" : "Save correction"}</Button>
                      <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p>{m.text}</p>
                    <p className="mt-1 text-xs text-muted">{KIND_LABEL[m.kind] ?? m.kind}{m.when ? `, ${formatWhen(m.when)}` : ""}{STATUS_NOTE[m.status] ? `, ${STATUS_NOTE[m.status]}` : ""}</p>
                    <div className="mt-2 flex flex-wrap gap-4 text-sm">
                      <button type="button" onClick={() => toggleSource(m.id)} aria-expanded={!!d} className="underline underline-offset-4">Where this came from</button>
                      <button type="button" onClick={() => setEditing({ id: m.id, text: m.text })} className="underline underline-offset-4">Correct</button>
                      <button type="button" onClick={() => remove(m)} disabled={busy === m.id} className="underline underline-offset-4">Remove</button>
                    </div>
                    {d && (
                      <div className="mt-3 border-l-2 border-line pl-3 text-sm text-muted">
                        {d.loading ? "Loading." : d.error ? d.error : (
                          <>
                            <p>{d.quote ? `You said: "${d.quote}"` : "No source sentence is available for this memory."}</p>
                            {d.history.length > 0 && <p className="mt-1">Earlier values: {d.history.map((h) => h.text).join("; ")}</p>}
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {page.next !== null && <Button variant="secondary" className="mt-6" disabled={loading} onClick={() => fetchPage(kind, page.next!, true)}>{loading ? "Loading" : "Load more"}</Button>}
    </div>
  );
}
