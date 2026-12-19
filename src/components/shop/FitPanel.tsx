import Link from "next/link";
import { CONFIDENCE_COPY, canImproveInPassport, describeBasis } from "@/domain/fit-passport/report";
import type { FitState } from "./useFit";

interface Props { state: FitState; slug: string; onRetry: () => void; onPick: (size: string) => void; canPick: (size: string) => boolean }
const link = "underline underline-offset-4";

export function FitPanel({ state, slug, onRetry, onPick, canPick }: Props) {
  return (
    <section aria-labelledby="fit-h" aria-busy={state.status === "loading"} className="mt-10 border border-ink bg-paper p-5">
      <h2 id="fit-h" className="text-2xl">Your fit</h2>
      <div className="mt-3 text-sm" aria-live="polite">
        {state.status === "signed_out" && (
          <p className="text-muted">Sign in and add your measurements or past purchases to see a size suggestion for this product.{" "}
            <Link className={link} href={`/login?next=${encodeURIComponent(`/product/${slug}`)}`}>Sign in</Link> or <Link className={link} href="/signup">create an account</Link>.</p>
        )}
        {state.status === "loading" && <p className="text-muted">Checking your fit.</p>}
        {state.status === "error" && (
          <p className="text-muted">We could not load your size suggestion. <button type="button" onClick={onRetry} className={link}>Try again</button></p>
        )}
        {state.status === "ready" && <Ready data={state.data} onPick={onPick} canPick={canPick} />}
      </div>
    </section>
  );
}

function Ready({ data, onPick, canPick }: { data: NonNullable<Extract<FitState, { status: "ready" }>["data"]>; onPick: Props["onPick"]; canPick: Props["canPick"] }) {
  const r = data.result;
  const improve = canImproveInPassport(r.missing) && (
    <p className="mt-3"><Link className={link} href="/fit-passport">Update your Fit Passport</Link> to improve this.</p>
  );
  const missing = r.missing.length > 0 && (
    <div className="mt-4">
      <h3 className="font-semibold">Would improve this suggestion</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{r.missing.map((m) => <li key={m}>{m}</li>)}</ul>
      {improve}
    </div>
  );

  if (r.status === "insufficient_data")
    return (
      <div>
        <p className="font-serif text-xl">We cannot suggest a size yet.</p>
        <p className="mt-2 text-muted">{r.explanation}</p>
        {missing}
        <p className="mt-4 text-muted">The garment measurements below show exactly how this product is cut.</p>
      </div>
    );

  return (
    <div>
      <p className="text-muted">Suggested starting size</p>
      <p className="font-serif text-5xl leading-none">{r.recommendedSize}</p>
      {r.alternativeSize && <p className="mt-2 text-muted">Alternative: {r.alternativeSize}</p>}
      <p className="mt-3"><span className="font-semibold capitalize">{r.confidence} confidence.</span> <span className="text-muted">{CONFIDENCE_COPY[r.confidence]}</span></p>
      <div className="mt-4">
        <h3 className="font-semibold">Why this size</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{r.factors.map((f) => <li key={f}>{f}</li>)}</ul>
      </div>
      {missing}
      <div className="mt-5 flex flex-wrap gap-3">
        {[r.recommendedSize, r.alternativeSize].filter((s): s is string => !!s).map((s, i) => (
          <button key={s} type="button" disabled={!canPick(s)} onClick={() => onPick(s)}
            className={`h-11 px-5 font-medium disabled:opacity-50 ${i === 0 ? "bg-claret text-paper hover:bg-claret-dark" : "border border-ink hover:bg-ink hover:text-paper"}`}>
            Select size {s}
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">{describeBasis(data.basedOn)} A suggestion, not a guaranteed fit.</p>
    </div>
  );
}
