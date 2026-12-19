"use client";
import { useState } from "react";

export function ConsentToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState<string | null>(null);

  async function change(next: boolean) {
    setErr(null); setOn(next);
    const res = await fetch("/api/fit-passport/consent", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) }).catch(() => null);
    if (!res?.ok) { setOn(!next); setErr("Could not change this setting. Please try again."); }
  }

  return (
    <section aria-labelledby="priv" className="border-t border-ink pt-6">
      <h2 id="priv" className="text-3xl">Memory and privacy</h2>
      <label className="mt-4 flex max-w-prose items-start gap-3">
        <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} className="mt-1 h-4 w-4 accent-[#5E1A2B]" />
        <span className="text-sm">Remember my preferences and fit outcomes to personalise recommendations.</span>
      </label>
      <ul className="mt-4 max-w-prose list-disc space-y-1 pl-5 text-sm text-muted">
        <li>Preferences, purchase outcomes and your concierge chats go to your private shopping memory. Nothing is shared with other shoppers.</li>
        <li>Measurements stay in your FitLoom account and are never sent to the memory.</li>
        <li>Turning this off stops new memories and recall. Memories already saved stay until you erase them.</li>
      </ul>
      <p role="alert" className="mt-2 text-sm text-danger">{err}</p>
    </section>
  );
}
