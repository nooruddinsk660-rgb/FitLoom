import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { saveSettings } from "@/server/settings";
import { SettingsInput } from "@/domain/settings/model";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PUT(req: Request) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 30, 60_000);
    const changed = await saveSettings(SettingsInput.parse(await req.json().catch(() => ({}))));
    await recordAdminAction(admin.sub, "settings.update", "settings", "store", changed.length ? `Changed: ${changed.join(", ")}` : "Saved, no changes");
    return Response.json({ ok: true, changed });
  } catch (e) { return apiError(e); }
}
