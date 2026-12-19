"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ERASE_PHRASE, FORGET_PHRASE, isConfirmed } from "@/domain/memory-controls/model";

function Action({ title, body, kept, phrase, endpoint, button, done }: { title: string; body: string; kept: string; phrase: string; endpoint: string; button: string; done: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ok = isConfirmed(value, phrase);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setPending(true); setMsg(null);
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: value }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Something went wrong. Nothing was changed." }); return; }
      setValue(""); setMsg({ ok: true, text: done }); router.refresh();
    } catch { setMsg({ ok: false, text: "Network error. Nothing was changed." }); } finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="border border-danger/40 bg-paper p-5">
      <h3 className="font-serif text-2xl">{title}</h3>
      <p className="mt-2 max-w-prose text-sm text-muted">{body}</p>
      <p className="mt-2 max-w-prose text-sm text-muted">{kept}</p>
      <label className="mt-4 block text-sm">Type <strong>{phrase}</strong> to confirm
        <input value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" className="mt-1 h-11 w-full max-w-sm border border-line bg-paper px-3 outline-none focus:border-ink" />
      </label>
      <button type="submit" disabled={!ok || pending} className="mt-4 h-11 bg-danger px-6 font-medium text-paper disabled:opacity-40">{pending ? "Working" : button}</button>
      <p role="status" className={`mt-3 text-sm ${msg && !msg.ok ? "text-danger" : "text-muted"}`}>{msg?.text}</p>
    </form>
  );
}

export function DangerZone() {
  return (
    <div className="space-y-6">
      <Action title="Forget my shopping memory" endpoint="/api/memory/forget" phrase={FORGET_PHRASE} button="Forget everything"
        body="Erases everything FitLoom has remembered from your chats, Fit Passport and feedback, and clears the activity list below. This cannot be undone."
        kept="Your Fit Passport, order history and wishlist stay as they are." done="Your shopping memory was erased." />
      <Action title="Erase all my FitLoom data" endpoint="/api/memory/erase" phrase={ERASE_PHRASE} button="Erase my data"
        body="Erases your shopping memory, Fit Passport, fit feedback, wishlist, bag and activity list, and turns memory off. This cannot be undone."
        kept="Your orders and payment records are kept because tax and accounting rules require it. They are never used to personalise anything. Your sign-in stays so you can still shop." done="Your data was erased and memory is off." />
    </div>
  );
}
