"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { safeNext } from "@/lib/safe-next";

const field = "mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const signup = mode === "signup";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setPending(true);
    const f = new FormData(e.currentTarget);
    const body = { email: f.get("email"), password: f.get("password"),
      ...(signup && { name: f.get("name"), personalisationConsent: f.get("consent") === "on" }) };
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? "Something went wrong."); return; }
      router.push(safeNext(next)); router.refresh();
    } catch { setError("Network error. Check your connection and try again."); }
    finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
      {signup && <label className="block text-sm">Name<input name="name" autoComplete="name" required className={field} /></label>}
      <label className="block text-sm">Email<input name="email" type="email" autoComplete="email" required className={field} /></label>
      <label className="block text-sm">Password
        <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 10 : 1} className={field} />
        {signup && <span className="mt-1 block text-xs text-muted">At least 10 characters.</span>}
      </label>
      {signup && (
        <label className="flex items-start gap-3 text-sm">
          <input name="consent" type="checkbox" className="mt-1 h-4 w-4 accent-[#6E1428]" />
          <span>Remember my shopping preferences and fit history to personalise recommendations. You can review, correct or erase this at any time.</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Please wait" : signup ? "Create account" : "Sign in"}</Button>
      <p className="text-sm text-muted">
        {signup ? "Already have an account? " : "New to FitLoom? "}
        <Link className="text-ink underline underline-offset-4" href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link>
      </p>
    </form>
  );
}
