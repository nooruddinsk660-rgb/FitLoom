"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { shirtPoster } from "@/domain/3d/poster";
import { boundsOf, shirtPositions, SPOTS, type ShirtMeasurements, type SpotName } from "@/domain/3d/shirt";
import { planViewer, type ViewerPlan } from "@/domain/3d/tier";
import type { ScreenSpots, ShirtScene, View } from "./ShirtScene"; // types only: three itself is loaded on demand
import { detectSignals, probeWebGL } from "./signals";

export interface SizeRow { size: string; m: ShirtMeasurements }
type Phase = "poster" | "loading" | "ready" | "lost" | "blank" | "error" | "unsupported";

const HOME: View = { yaw: 0, pitch: 6, zoom: 1 };
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (n: number) => String(Math.round(n * 10) / 10);
const angleWords = (yaw: number) => {
  const a = Math.abs(Math.round(yaw)), side = yaw < 0 ? "left" : "right";
  return a < 20 ? "the front" : a < 70 ? `a three-quarter view from the ${side}` : a < 110 ? `the ${side} side` : a < 160 ? `a three-quarter view from the back ${side}` : "the back";
};
const SPOT_TEXT: Record<SpotName, (m: ShirtMeasurements) => string> = {
  chest: (m) => `Chest: ${num(m.chestCm)} cm around the garment at the underarm line.`,
  shoulder: (m) => `Shoulder: ${num(m.shoulderCm)} cm from seam to seam.`,
  length: (m) => `Length: ${num(m.lengthCm)} cm from the top of the shoulder to the hem.`,
  sleeve: (m) => `Sleeve: ${num(m.sleeveCm)} cm from the shoulder seam to the cuff.`,
};

const ctl = "h-10 min-w-10 border border-line bg-paper px-3 text-sm hover:border-ink disabled:pointer-events-none disabled:opacity-50";

/**
 * Shows the garment in the selected size, drawn from the size chart. A flat poster first; 3D on request.
 * Everything the canvas shows is also in the measurements table and the text below it.
 */
export function SizeViewer({ colourName, colourHex, rows, size }: { colourName: string; colourHex: string; rows: SizeRow[]; size: string | null }) {
  const shown = rows.find((r) => r.size === size) ?? rows[Math.floor(rows.length / 2)];
  // Geometry is worked out only for what is on screen, and the framing of the largest size only when 3D starts: page load stays light.
  const cache = useMemo(() => new Map<string, Float32Array>(), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const positionsFor = useCallback((s: string) => { let p = cache.get(s); if (!p) { p = shirtPositions(rows.find((r) => r.size === s)!.m); cache.set(s, p); } return p; }, [cache, rows]);
  const shownPos = useMemo(() => positionsFor(shown.size), [positionsFor, shown.size]);
  const frameFor = useCallback(() => { // frame the largest size, so switching size shows true relative scale
    const big = rows.reduce((a, b) => (b.m.chestCm > a.m.chestCm ? b : a)); const b = boundsOf(positionsFor(big.size));
    return { halfWidth: Math.max(Math.abs(b.minX), Math.abs(b.maxX)), halfHeight: (b.maxY - b.minY) / 2, centreY: (b.minY + b.maxY) / 2 };
  }, [rows, positionsFor]);
  const poster = useMemo(() => shirtPoster(shownPos), [shownPos]);

  const [plan, setPlan] = useState<ViewerPlan | null>(null);
  const [phase, setPhase] = useState<Phase>("poster");
  const [view, setView] = useState<View>(HOME);
  const [spot, setSpot] = useState<SpotName | null>(null);
  const [live, setLive] = useState("");
  const [canvasKey, setCanvasKey] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ShirtScene | null>(null);
  const spotEls = useRef<Partial<Record<SpotName, HTMLButtonElement | null>>>({});
  const latest = useRef({ shownPos, colourHex, view, plan, frameFor });
  latest.current = { shownPos, colourHex, view, plan, frameFor };
  const first = useRef(true);
  const start = useCallback(() => setPhase(probeWebGL() ? "loading" : "unsupported"), []);

  useEffect(() => { setPlan(planViewer(detectSignals())); }, []);

  const moveSpots = useCallback((p: ScreenSpots) => {
    for (const s of SPOTS) { const el = spotEls.current[s]; if (el) { el.style.left = `${p[s].x}px`; el.style.top = `${p[s].y}px`; } }
  }, []);

  const active = phase === "loading" || phase === "ready";
  useEffect(() => { // build the scene when 3D is switched on, and take it down when it is switched off
    if (!active) return;
    const canvas = canvasRef.current; if (!canvas) return;
    let cancelled = false, scene: ShirtScene | null = null;
    (async () => {
      try {
        const { createShirtScene } = await import("./ShirtScene");
        if (cancelled) return;
        const l = latest.current, frame = l.frameFor();
        scene = createShirtScene(canvas, { positions: l.shownPos, fill: l.colourHex, centreY: frame.centreY, halfWidth: frame.halfWidth, halfHeight: frame.halfHeight,
          antialias: l.plan?.antialias ?? true, maxPixelRatio: l.plan?.maxPixelRatio ?? 1.5, animate: l.plan?.animate ?? true, onFrame: moveSpots, onLost: () => setPhase("lost") });
        sceneRef.current = scene; scene.setView(l.view, false); scene.renderNow();
        requestAnimationFrame(() => { if (!cancelled) setPhase(scene!.looksBlank() ? "blank" : "ready"); });
      } catch { if (!cancelled) setPhase("error"); }
    })();
    return () => { cancelled = true; scene?.dispose(); sceneRef.current = null; };
  }, [active, canvasKey, moveSpots]);

  useEffect(() => { sceneRef.current?.setShirt(shownPos, plan?.animate ?? true); }, [shownPos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sceneRef.current?.setFill(colourHex); }, [colourHex]);
  useEffect(() => { sceneRef.current?.setView(view, plan?.animate ?? true); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sceneRef.current?.setSpot(spot); }, [spot, phase]);

  useEffect(() => { // bigger devices on a good connection load 3D when the viewer scrolls into view; everyone else taps the button
    const el = stageRef.current; if (!el || !plan?.autoLoad || phase !== "poster" || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { start(); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el); return () => io.disconnect();
  }, [plan, phase, start]);

  useEffect(() => { // say what changed, once, politely
    if (first.current) { first.current = false; return; }
    setLive(`Showing size ${shown.size}, ${colourName}. Chest ${num(shown.m.chestCm)} centimetres, shoulder ${num(shown.m.shoulderCm)}, length ${num(shown.m.lengthCm)}, sleeve ${num(shown.m.sleeveCm)}.`);
  }, [shown.size, colourName]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (phase !== "ready") return;
    const t = setTimeout(() => setLive(`Viewing ${angleWords(view.yaw)}.`), 400); return () => clearTimeout(t);
  }, [view.yaw, phase]);

  const rotate = (d: number) => setView((v) => ({ ...v, yaw: wrap(v.yaw + d) }));
  const tilt = (d: number) => setView((v) => ({ ...v, pitch: clamp(v.pitch + d, -15, 35) }));
  const zoom = (f: number) => setView((v) => ({ ...v, zoom: clamp(v.zoom * f, 0.7, 2.2) }));
  const onKey = (e: KeyboardEvent) => {
    const k = e.key; const handled = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "_", "0", "Home"].includes(k);
    if (!handled) return; e.preventDefault();
    if (k === "ArrowLeft") rotate(-15); else if (k === "ArrowRight") rotate(15);
    else if (k === "ArrowUp") tilt(6); else if (k === "ArrowDown") tilt(-6);
    else if (k === "+" || k === "=") zoom(1.15); else if (k === "-" || k === "_") zoom(1 / 1.15); else setView(HOME);
  };
  const drag = useRef<{ x: number; id: number } | null>(null);
  const onDown = (e: PointerEvent) => { if (phase === "ready" && (e.target as HTMLElement).tagName === "CANVAS") { drag.current = { x: e.clientX, id: e.pointerId }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } };
  const onMove = (e: PointerEvent) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; d.x = e.clientX; rotate(dx * 0.45); };
  const onUp = () => { drag.current = null; };

  const retry = () => { setCanvasKey((k) => k + 1); start(); };
  const stop = () => { setSpot(null); setPhase("poster"); };
  const m = shown.m;
  const summary = `Size ${shown.size}, ${colourName}: chest ${num(m.chestCm)} cm, shoulder ${num(m.shoulderCm)} cm, length ${num(m.lengthCm)} cm, sleeve ${num(m.sleeveCm)} cm.`;

  return (
    <section aria-labelledby="size-viewer-h" data-viewer-state={phase} data-tier={plan?.tier ?? "unknown"} data-size={shown.size} data-yaw={Math.round(view.yaw)} className="mt-10">
      <h2 id="size-viewer-h" className="text-xl">Size viewer</h2>
      <p className="mt-1 text-xs text-muted">Illustration of the garment measurements. It shows the shape the chart describes, not how the cloth drapes or how it will fit you.</p>

      <div ref={stageRef} role="group" aria-roledescription={phase === "ready" ? "3D viewer" : undefined} tabIndex={phase === "ready" ? 0 : undefined}
        aria-label={phase === "ready" ? `Shirt, ${summary} Use the arrow keys to rotate, plus and minus to zoom, zero to reset.` : `Flat picture of the shirt. ${summary}`}
        onKeyDown={phase === "ready" ? onKey : undefined} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="relative mt-3 aspect-[4/3] w-full touch-pan-y select-none overflow-hidden border border-line bg-bone">
        <svg viewBox={poster.viewBox} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" role="img" aria-hidden={phase === "ready" || undefined}
          aria-label={`Front view of the shirt in size ${shown.size}, drawn to scale.`} data-testid="poster">
          <g fill={colourHex} stroke="#1D1B19" strokeWidth="0.35" strokeLinejoin="round">{poster.sleeves.map((d, i) => <path key={i} d={d} />)}<path d={poster.body} /></g>
          <g fill="none" stroke="#1D1B19" strokeOpacity="0.4" strokeWidth="0.3"><path d={poster.neck} /><path d={poster.centre} /></g>
          <g stroke="#1D1B19" strokeWidth="0.5"><path d={`M${poster.scaleBar.x} ${poster.scaleBar.y} h${poster.scaleBar.length}`} /></g>
          <text x={poster.scaleBar.x + poster.scaleBar.length + 1.5} y={poster.scaleBar.y + 1.2} fontSize="3.2" fill="#6B665D" fontFamily="inherit">10 cm</text>
        </svg>
        {active && <canvas key={canvasKey} ref={canvasRef} aria-hidden="true" className={cn("absolute inset-0 h-full w-full transition-opacity duration-200", phase === "ready" ? "opacity-100" : "opacity-0")} />}
        {phase === "ready" && SPOTS.map((s, i) => (
          <button key={s} type="button" ref={(el) => { spotEls.current[s] = el; }} aria-pressed={spot === s} aria-label={`${i + 1}. ${SPOT_TEXT[s](m)}`}
            onClick={() => setSpot((cur) => (cur === s ? null : s))}
            className={cn("absolute z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-xs font-medium",
              spot === s ? "border-claret bg-claret text-paper" : "border-ink bg-paper text-ink hover:bg-claret-tint")}>{i + 1}</button>
        ))}
      </div>

      <div className="mt-2 flex min-h-10 flex-wrap items-center gap-2">
        {phase === "poster" && plan && plan.tier !== "none" && <button type="button" className={ctl} onClick={start}>View in 3D</button>}
        {phase === "loading" && <button type="button" className={ctl} disabled>Loading 3D…</button>}
        {phase === "ready" && (
          <>
            <div role="group" aria-label="Viewing angle" className="flex gap-2">
              {([["Front", 0], ["Side", 90], ["Back", 180]] as const).map(([label, yaw]) => (
                <button key={label} type="button" className={cn(ctl, Math.abs(wrap(view.yaw - yaw)) < 1 && "border-ink bg-ink text-paper")} aria-pressed={Math.abs(wrap(view.yaw - yaw)) < 1} onClick={() => setView((v) => ({ ...v, yaw }))}>{label}</button>
              ))}
            </div>
            <div role="group" aria-label="Rotate and zoom" className="flex flex-wrap gap-2">
              <button type="button" className={ctl} aria-label="Rotate left" onClick={() => rotate(-15)}>←</button>
              <button type="button" className={ctl} aria-label="Rotate right" onClick={() => rotate(15)}>→</button>
              <button type="button" className={ctl} aria-label="Tilt up" onClick={() => tilt(6)}>↑</button>
              <button type="button" className={ctl} aria-label="Tilt down" onClick={() => tilt(-6)}>↓</button>
              <button type="button" className={ctl} aria-label="Zoom in" onClick={() => zoom(1.15)}>+</button>
              <button type="button" className={ctl} aria-label="Zoom out" onClick={() => zoom(1 / 1.15)}>−</button>
              <button type="button" className={ctl} onClick={() => setView(HOME)}>Reset view</button>
              <button type="button" className={ctl} onClick={stop}>Close 3D</button>
            </div>
          </>
        )}
        {phase === "lost" && <><span className="text-sm">3D paused because the graphics were interrupted.</span><button type="button" className={ctl} onClick={retry}>Restore 3D</button></>}
        {phase === "error" && <><span className="text-sm">3D could not load. The picture and the table show the same measurements.</span><button type="button" className={ctl} onClick={retry}>Try again</button></>}
        {phase === "blank" && <span className="text-sm">3D did not draw on this device, so the flat picture stays. The table shows the same measurements.</span>}
        {phase === "unsupported" && <span className="text-sm">3D is not available in this browser. The picture and the table show the same measurements.</span>}
        {plan?.tier === "none" && <span className="text-sm text-muted">3D is not available in this browser. The picture and the table show the same measurements.</span>}
      </div>

      <p className="mt-2 text-sm">{summary}</p>
      {spot && phase === "ready" && (
        <p role="status" className="mt-2 border-l-2 border-claret pl-3 text-sm">{SPOT_TEXT[spot](m)} <a href="#garment-measurements" className="underline underline-offset-4">See the table</a></p>
      )}
      <p className="mt-2 text-xs text-muted">Chest, shoulder, length and sleeve come from the table below. The neck, shoulder slope, body depth and sleeve taper are illustrative.</p>
      <p role="status" aria-live="polite" className="sr-only">{live}</p>
    </section>
  );
}
