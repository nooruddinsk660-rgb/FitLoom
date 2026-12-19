"use client";
import { useCallback, useMemo, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { buildConstellation, type ConstellationNode } from "@/domain/memory-constellation/layout";
import { formatWhen, KINDS, KIND_LABEL, type MemoryItem, type MemoryKind, type MemoryPageView } from "@/domain/memory-controls/model";

type SourceState = { loading: true } | { loading: false; quote: string | null; history: MemoryItem[]; error?: string };

const NODE_SHAPE_DESC: Record<string, string> = {
  pref: "circle",
  plan: "square",
  detail: "diamond",
  people: "ring",
};

function Marker({ kind, clash, selected }: { kind: string; clash: boolean; selected: boolean }) {
  const fill = selected ? "#5E1A2B" : kind === "people" ? "#FFFFFF" : "#1D1B19";
  const stroke = selected || clash ? "#5E1A2B" : "#1D1B19";
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden="true">
      {clash && <circle cx="14" cy="14" r="12.5" fill="none" stroke="#5E1A2B" strokeWidth="1.2" strokeDasharray="3 2" />}
      {kind === "plan" ? (
        <rect x="8.5" y="8.5" width="11" height="11" fill={fill} stroke={stroke} strokeWidth="1.4" />
      ) : kind === "detail" ? (
        <polygon points="14,6.5 21.5,14 14,21.5 6.5,14" fill={fill} stroke={stroke} strokeWidth="1.4" />
      ) : (
        <circle cx="14" cy="14" r="6" fill={fill} stroke={stroke} strokeWidth={kind === "people" ? "1.8" : "1.4"} />
      )}
      {clash && (
        <text x="14" y="17.2" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={selected || kind !== "people" ? "#FFFFFF" : "#5E1A2B"}>
          !
        </text>
      )}
    </svg>
  );
}

/**
 * Pattern-block Memory Constellation (S4).
 * Shows real memories from Geniffy in a calm, deterministic quadrant map on a bone ground.
 * Never invents nodes, scores or connections; an empty memory shows an empty field.
 */
export function MemoryConstellation({ initial }: { initial: MemoryPageView | null }) {
  const [filter, setFilter] = useState<MemoryKind>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [source, setSource] = useState<Record<number, SourceState | undefined>>({});

  const items = initial?.items ?? [];
  const layout = useMemo(() => buildConstellation(items, filter), [items, filter]);
  const selected: ConstellationNode | null = useMemo(
    () => layout.nodes.find((n) => n.id === selectedId) ?? null,
    [layout.nodes, selectedId]
  );

  const loadSource = useCallback(async (id: number) => {
    setSource((s) => ({ ...s, [id]: { loading: true } }));
    const res = await fetch(`/api/memory/items/${id}`).catch(() => null);
    const data = await res?.json().catch(() => null);
    setSource((s) => ({
      ...s,
      [id]: res?.ok
        ? { loading: false, quote: data?.memory?.quote ?? null, history: data?.history ?? [] }
        : { loading: false, quote: null, history: [], error: data?.error ?? "Could not load the source." },
    }));
  }, []);

  const onMapKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (layout.nodes.length === 0) return;
    if (e.key === "Escape") {
      setSelectedId(null);
      return;
    }
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const idx = layout.nodes.findIndex((n) => n.id === selectedId);
    const step = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = idx < 0 ? 0 : (idx + step + layout.nodes.length) % layout.nodes.length;
    setSelectedId(layout.nodes[nextIdx].id);
  };

  if (!initial) {
    return (
      <div className="border border-line bg-paper p-6">
        <p className="font-serif text-xl">Memory map unavailable right now.</p>
        <p className="mt-2 text-sm text-muted">Connect the memory service to view your saved preferences on the map. No placeholder memories are ever drawn here.</p>
      </div>
    );
  }

  const clashCount = layout.nodes.filter((n) => n.clash).length;
  const selSrc = selected ? source[selected.id] : undefined;

  return (
    <div>
      <p className="max-w-prose text-sm text-muted">
        Illustration of the memories currently listed below, grouped by type. Measurements and orders are never placed on this map.
      </p>

      <div role="group" aria-label="Filter memory map" className="mt-4 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => { setFilter(k); setSelectedId(null); }}
            className={cn(
              "border px-3 py-1.5 text-sm transition-colors duration-150",
              filter === k ? "border-claret bg-claret text-paper" : "border-line bg-paper hover:border-ink"
            )}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div
        role="region"
        aria-label={`Memory map showing ${layout.nodes.length} ${layout.nodes.length === 1 ? "memory" : "memories"}`}
        onKeyDown={onMapKey}
        className="relative mt-4 aspect-[3/2] w-full overflow-hidden border border-line bg-bone"
      >
        <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="h-full w-full" aria-hidden="true">
          {/* Tailor's pattern grid & concentric recency rings */}
          {layout.rings.map((r) => (
            <circle key={r} cx={layout.cx} cy={layout.cy} r={r} fill="none" stroke="#1D1B19" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 5" />
          ))}
          <line x1="24" y1={layout.cy} x2={layout.width - 24} y2={layout.cy} stroke="#1D1B19" strokeOpacity="0.22" strokeWidth="1" />
          <line x1={layout.cx} y1="20" x2={layout.cx} y2={layout.height - 20} stroke="#1D1B19" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx={layout.cx} cy={layout.cy} r="3" fill="#1D1B19" fillOpacity="0.45" />

          {/* Honest connections only: same type spine, or recorded on the same calendar day */}
          {layout.edges.map((e) => (
            <line
              key={`${e.from}-${e.to}-${e.reason}`}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke={selected && (e.from === selected.id || e.to === selected.id) ? "#5E1A2B" : "#1D1B19"}
              strokeOpacity={selected && (e.from === selected.id || e.to === selected.id) ? "0.7" : "0.26"}
              strokeWidth={selected && (e.from === selected.id || e.to === selected.id) ? "1.5" : "1"}
              strokeDasharray={e.reason === "same_day" ? "4 4" : undefined}
            />
          ))}
        </svg>

        {/* Crisp HTML quadrant labels */}
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 text-xs font-medium uppercase tracking-wide text-muted">Preferences</span>
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-2.5 text-xs font-medium uppercase tracking-wide text-muted">Plans</span>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-3 text-xs font-medium uppercase tracking-wide text-muted">Details</span>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-3 text-xs font-medium uppercase tracking-wide text-muted">People</span>

        {layout.nodes.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <p className="max-w-sm border border-line bg-paper px-4 py-3 text-sm text-muted">
              Your memory field is empty{filter !== "all" ? ` for ${KIND_LABEL[filter].toLowerCase()}` : ""}. Save preferences in your Fit Passport or talk to the concierge (with memory on) to see items appear here.
            </p>
          </div>
        ) : (
          layout.nodes.map((n, i) => {
            const isSel = selected?.id === n.id;
            const leftPct = (n.x / layout.width) * 100;
            const topPct = (n.y / layout.height) * 100;
            return (
              <button
                key={n.id}
                type="button"
                aria-pressed={isSel}
                aria-label={`${i + 1}. ${KIND_LABEL[n.kind] ?? n.kind}${n.clash ? ", disagrees with another memory" : ""}: ${n.item.text}`}
                onClick={() => setSelectedId((cur) => (cur === n.id ? null : n.id))}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-0.5 transition-transform duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-claret",
                  isSel ? "z-20 scale-110" : "z-10 hover:scale-105"
                )}
              >
                <Marker kind={n.kind} clash={n.clash} selected={isSel} />
              </button>
            );
          })
        )}
      </div>

      {/* Legend (never colour alone) */}
      <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        {(["pref", "plan", "detail", "people"] as const).map((k) => (
          <div key={k} className="flex items-center gap-1.5">
            <dt className="sr-only">{KIND_LABEL[k]} shape</dt>
            <dd className="flex items-center gap-1.5">
              <Marker kind={k} clash={false} selected={false} />
              <span>{KIND_LABEL[k]} ({NODE_SHAPE_DESC[k]})</span>
            </dd>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <dd className="flex items-center gap-1.5">
            <Marker kind="detail" clash={true} selected={false} />
            <span>Disagrees (dashed ring, !)</span>
          </dd>
        </div>
        <span className="border-l border-line pl-3">Solid line: same type. Dashed line: saved the same day.</span>
      </dl>

      <p role="status" aria-live="polite" className="mt-2 text-xs text-muted">
        Showing {layout.nodes.length} {layout.nodes.length === 1 ? "memory" : "memories"}
        {clashCount > 0 ? `, ${clashCount} flagged for review` : ""}. Select any marker to inspect it, or use Left and Right arrow keys.
      </p>

      {selected && (
        <article aria-label="Selected memory" className="mt-4 border border-ink bg-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              {KIND_LABEL[selected.kind] ?? selected.kind}
              {selected.item.when ? `, ${formatWhen(selected.item.when)}` : ""}
              {selected.clash ? " — Disagrees with another memory" : ""}
            </p>
            <button type="button" onClick={() => setSelectedId(null)} className="text-xs underline underline-offset-4">
              Close
            </button>
          </div>
          <p className="mt-2 font-serif text-xl">{selected.item.text}</p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <button
              type="button"
              onClick={() => void loadSource(selected.id)}
              disabled={selSrc?.loading}
              className="underline underline-offset-4 disabled:opacity-50"
            >
              {selSrc?.loading ? "Loading source…" : "Where this came from"}
            </button>
            <a href={`#mem-${selected.id}`} className="underline underline-offset-4">
              Manage in list
            </a>
          </div>
          {selSrc && !selSrc.loading && (
            <div className="mt-3 border-l-2 border-claret pl-3 text-sm text-muted">
              {selSrc.error ? (
                <p>{selSrc.error}</p>
              ) : (
                <>
                  <p>{selSrc.quote ? `You said: "${selSrc.quote}"` : "No source sentence is available for this memory."}</p>
                  {selSrc.history.length > 0 && <p className="mt-1">Earlier values: {selSrc.history.map((h) => h.text).join("; ")}</p>}
                </>
              )}
            </div>
          )}
        </article>
      )}
    </div>
  );
}
