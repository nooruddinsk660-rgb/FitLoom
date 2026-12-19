"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function MemorySummary() {
  const [state, setState] = useState<{ status: "idle" | "loading" | "ready" | "error"; text?: string }>({ status: "idle" });
  async function load() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/memory/summary");
      const data = await res.json().catch(() => null);
      setState(res.ok ? { status: "ready", text: data.summary } : { status: "error", text: data?.error ?? "Could not load your summary." });
    } catch { setState({ status: "error", text: "Network error. Try again." }); }
  }
  return (
    <div>
      <Button type="button" disabled={state.status === "loading"} onClick={load}>{state.status === "loading" ? "Reading your memory" : state.status === "ready" ? "Refresh" : "What do you remember about me?"}</Button>
      <div aria-live="polite" className="mt-4">
        {state.status === "ready" && <blockquote className="max-w-prose whitespace-pre-line border-l-2 border-claret pl-4 text-muted">{state.text}</blockquote>}
        {state.status === "error" && <p role="alert" className="text-sm text-danger">{state.text}</p>}
      </div>
    </div>
  );
}
