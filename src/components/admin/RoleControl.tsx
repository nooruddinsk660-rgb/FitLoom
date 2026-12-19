"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function RoleControl({ userId, role, isSelf }: { userId: string; role: string; isSelf: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const next = role === "ADMIN" ? "CUSTOMER" : "ADMIN";

  async function change() {
    if (!window.confirm(next === "ADMIN" ? "Give this person full admin access?" : "Remove this person's admin access?")) return;
    setPending(true); setMsg(null);
    const res = await fetch(`/api/admin/customers/${userId}/role`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: next }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok) { setMsg({ ok: true, text: next === "ADMIN" ? "They are now an admin. They need to sign in again to use it." : "Admin access removed." }); router.refresh(); }
    else setMsg({ ok: false, text: data?.error ?? "Could not change the role." });
    setPending(false);
  }
  return (
    <div>
      <p className="text-sm">Role: <strong>{role === "ADMIN" ? "Admin" : "Customer"}</strong></p>
      {isSelf ? <p className="mt-2 text-xs text-muted">You cannot change your own role.</p>
        : <button type="button" onClick={change} disabled={pending} className="mt-2 h-10 border border-ink px-4 text-sm hover:bg-ink hover:text-paper disabled:opacity-50">{next === "ADMIN" ? "Make admin" : "Remove admin access"}</button>}
      <p role="status" className={`mt-2 text-xs ${msg && !msg.ok ? "text-danger" : "text-muted"}`}>{msg?.text}</p>
    </div>
  );
}
