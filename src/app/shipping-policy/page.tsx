import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy/PolicyPage";
import { shippingPolicy } from "@/domain/policies/content";
import { getShippingConfig } from "@/server/settings";

export const metadata: Metadata = { title: "Shipping policy" };
export const dynamic = "force-dynamic"; // the fee comes from admin settings, so this page always shows the real one

export default async function Page() { return <PolicyPage policy={shippingPolicy(await getShippingConfig())} />; }
