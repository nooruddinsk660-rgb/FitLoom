import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettings() {
  const settings = await getSettings();
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Settings</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">Changes apply to the next order or page view. Every change is recorded in the audit log.</p>
      <SettingsForm initial={settings} />
    </div>
  );
}
