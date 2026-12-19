import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "./session";

/** Pages: the signed cookie is not enough. Roles are re-read from the database so a demoted admin loses access at once. */
export async function requireAdminPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/admin");
  const u = await db.user.findUnique({ where: { id: s.sub }, select: { id: true, role: true, email: true, name: true } });
  if (!u || u.role !== "ADMIN") redirect("/");
  return u;
}
