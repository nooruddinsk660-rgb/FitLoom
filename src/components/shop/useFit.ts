"use client";
import { useEffect, useState } from "react";
import type { FitReport } from "@/domain/fit-passport/report";

export type FitState =
  | { status: "signed_out" } | { status: "loading" } | { status: "error" } | { status: "ready"; data: FitReport };

/** Fetches the deterministic size suggestion for the chosen colour. Re-runs when the colour changes or on retry. */
export function useFit(slug: string, colour: string, signedIn: boolean) {
  const [state, setState] = useState<FitState>(signedIn ? { status: "loading" } : { status: "signed_out" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!signedIn) { setState({ status: "signed_out" }); return; }
    const ac = new AbortController();
    setState({ status: "loading" });
    fetch(`/api/fit?slug=${encodeURIComponent(slug)}&colour=${encodeURIComponent(colour)}`, { signal: ac.signal })
      .then(async (r) => {
        if (r.status === 401) return setState({ status: "signed_out" });
        if (!r.ok) return setState({ status: "error" });
        setState({ status: "ready", data: await r.json() });
      })
      .catch((e) => { if (e?.name !== "AbortError") setState({ status: "error" }); });
    return () => ac.abort();
  }, [slug, colour, signedIn, nonce]);

  return { state, retry: () => setNonce((n) => n + 1) };
}
