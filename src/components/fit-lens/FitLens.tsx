"use client";
import Link from "next/link";
import { analyzeFitLens, type EaseStatus } from "@/domain/fit-lens/model";
import type { BodyMeasurements, FitPref } from "@/domain/fit-engine/types";

interface Props {
  body: BodyMeasurements;
  garment: { size: string; chestCm?: number | null; shoulderCm?: number | null };
  cut: FitPref;
  preferredFit?: FitPref | null;
}

const BADGE: Record<EaseStatus, { symbol: string; label: string; colorClass: string; stroke: string; pattern?: string }> = {
  tight: { symbol: "!", label: "Tight", colorClass: "border-claret text-claret bg-claret-tint", stroke: "#6E1428", pattern: "url(#fit-lens-hatch)" },
  target: { symbol: "✓", label: "On target", colorClass: "border-ink text-ink bg-paper", stroke: "#1D1B19" },
  loose: { symbol: "○", label: "Loose", colorClass: "border-warn text-warn bg-paper", stroke: "#8A5A00", pattern: "url(#fit-lens-dots)" },
};

/**
 * Pattern-block Fit Lens (S2).
 * Abstract tailor's dress form built strictly from typed chest & shoulder measurements.
 * Never shows a face, skin tone, gender, waist/hip, or cloth simulation.
 */
export function FitLens({ body, garment, cut, preferredFit }: Props) {
  const analysis = analyzeFitLens({ body, garment, cut, preferredFit });

  if (!analysis) {
    return (
      <section aria-labelledby="fit-lens-h" className="mt-6 border border-line bg-bone/50 p-4">
        <h3 id="fit-lens-h" className="font-serif text-lg">Fit Lens</h3>
        <p className="mt-1 text-xs text-muted">
          Add your optional chest or shoulder measurement in your{" "}
          <Link href="/fit-passport" className="underline underline-offset-4">Fit Passport</Link>{" "}
          to compare size {garment.size} against your numbers.
        </p>
      </section>
    );
  }

  const chestZone = analysis.zones.find((z) => z.zone === "chest");
  const shoulderZone = analysis.zones.find((z) => z.zone === "shoulder");
  const chestVisual = chestZone ? BADGE[chestZone.status] : null;
  const shoulderVisual = shoulderZone ? BADGE[shoulderZone.status] : null;

  return (
    <section aria-labelledby="fit-lens-h" className="mt-6 border border-line bg-paper p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="fit-lens-h" className="font-serif text-xl">Fit Lens — size {garment.size}</h3>
        <span className="text-xs text-muted capitalize">{analysis.fitBand} ease target</span>
      </div>
      <p className="mt-1 text-xs text-muted">
        Illustration of the fit engine&apos;s output. Compares your typed chest and shoulder measurements with this size chart only — never a body scan or cloth simulation.
      </p>

      <div className="mt-4 grid gap-5 sm:grid-cols-[15rem_1fr] sm:items-center">
        <figure className="border border-line bg-bone p-3">
          <svg
            viewBox="0 0 320 200"
            className="mx-auto block w-full max-w-[260px]"
            role="img"
            aria-label={`Tailor's form comparing size ${garment.size}. ${analysis.zones.map((z) => z.summary).join(". ")}.`}
          >
            <defs>
              <pattern id="fit-lens-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="8" stroke="#6E1428" strokeWidth="1.5" strokeOpacity="0.45" />
              </pattern>
              <pattern id="fit-lens-dots" width="8" height="8" patternUnits="userSpaceOnUse">
                <circle cx="4" cy="4" r="1.3" fill="#8A5A00" fillOpacity="0.55" />
              </pattern>
            </defs>

            {/* Garment outline pattern (with hatch/dots for tight/loose ease) */}
            <path
              d={analysis.garmentPath}
              fill={chestVisual?.pattern ?? "none"}
              stroke={chestVisual?.stroke ?? "#1D1B19"}
              strokeWidth="1.6"
              strokeDasharray="5 3"
              strokeLinejoin="round"
            />

            {/* Abstract bone tailor's dress form */}
            <path
              d={analysis.torsoPath}
              fill="#FAF7F2"
              stroke="#1D1B19"
              strokeWidth="1.3"
              strokeOpacity="0.85"
              strokeLinejoin="round"
            />

            {/* Center plumb line */}
            <line x1="160" y1="42" x2="160" y2="176" stroke="#1D1B19" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 3" />

            {/* Shoulder measurement guide line */}
            {shoulderZone && shoulderVisual && (
              <g>
                <line
                  x1={160 - analysis.garmentShoulderHalfW}
                  y1={analysis.shoulderLineY - 3}
                  x2={160 + analysis.garmentShoulderHalfW}
                  y2={analysis.shoulderLineY - 3}
                  stroke={shoulderVisual.stroke}
                  strokeWidth="2.2"
                />
                <circle cx={160 - analysis.garmentShoulderHalfW} cy={analysis.shoulderLineY - 3} r="3.5" fill={shoulderVisual.stroke} />
                <circle cx={160 + analysis.garmentShoulderHalfW} cy={analysis.shoulderLineY - 3} r="3.5" fill={shoulderVisual.stroke} />
              </g>
            )}

            {/* Chest measurement guide line */}
            {chestZone && chestVisual && (
              <g>
                <line
                  x1={160 - analysis.garmentChestHalfW}
                  y1={analysis.chestLineY}
                  x2={160 + analysis.garmentChestHalfW}
                  y2={analysis.chestLineY}
                  stroke={chestVisual.stroke}
                  strokeWidth="2.2"
                />
                <circle cx={160 - analysis.garmentChestHalfW} cy={analysis.chestLineY} r="3.5" fill={chestVisual.stroke} />
                <circle cx={160 + analysis.garmentChestHalfW} cy={analysis.chestLineY} r="3.5" fill={chestVisual.stroke} />
              </g>
            )}
          </svg>
          <figcaption className="mt-2 text-center text-[11px] text-muted">
            Solid form: your measurements. Dashed outline: garment size {garment.size}.
          </figcaption>
        </figure>

        <div className="space-y-3">
          {analysis.zones.map((z) => {
            const b = BADGE[z.status];
            return (
              <div key={z.zone} className="border-b border-line pb-3 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{z.label}</p>
                  <span className={`inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-medium ${b.colorClass}`}>
                    <span aria-hidden="true">{b.symbol}</span>
                    {b.label}
                  </span>
                </div>
                <p className="mt-1 text-sm">{z.summary}</p>
                <p className="mt-0.5 text-xs text-muted">Your body: {z.bodyCm} cm · Garment: {z.garmentCm} cm</p>
              </div>
            );
          })}

          {analysis.missingBody.length > 0 && (
            <p className="text-xs text-muted">
              Not entered yet: {analysis.missingBody.join(" and ")}.{" "}
              <Link href="/fit-passport" className="underline underline-offset-4">Add in Fit Passport</Link>
            </p>
          )}
        </div>
      </div>

      {/* Ease legend (never colour alone) */}
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted" aria-label="Ease legend">
        <li><span className="font-semibold text-claret">!</span> Tight (below target, diagonal hatch)</li>
        <li><span className="font-semibold text-ink">✓</span> On target (inside band)</li>
        <li><span className="font-semibold text-warn">○</span> Loose (above target, dots)</li>
      </ul>
    </section>
  );
}
