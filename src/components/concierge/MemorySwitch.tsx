"use client";
import { useState } from "react";

export function MemorySwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  async function change(next: boolean) {
    setErr(null); setOn(next);
    const res = await fetch("/api/fit-passport/consent", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) }).catch(() => null);
    if (!res?.ok) { setOn(!next); setErr("Could not change this. Try again."); }
  }
  return (
    <div className="text-sm">
      <label className="flex items-center gap-3">
        <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} className="h-4 w-4 accent-[#6E1428]" />
        <span>Use and update my shopping memory</span>
      </label>
      <p className="mt-1 text-xs text-muted">{on ? "Your preferences are recalled, and this chat is saved to your private memory." : "Nothing is recalled or saved. The concierge answers from the catalogue alone."}</p>
      <p role="alert" className="text-xs text-danger">{err}</p>
    </div>
  );
}
