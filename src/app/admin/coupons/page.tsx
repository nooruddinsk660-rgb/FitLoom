import type { Metadata } from "next";
import { CouponManager } from "@/components/admin/CouponManager";
import { listAdminCoupons } from "@/server/admin-coupons";

export const metadata: Metadata = { title: "Coupons" };

export default async function AdminCoupons() {
  const coupons = await listAdminCoupons();
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Coupons</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">Every rule is enforced on the server when a shopper checks out. A code that was used keeps its terms; pause it instead of changing it. Abandoned checkouts give the code back.</p>
      <CouponManager coupons={coupons} />
    </div>
  );
}
