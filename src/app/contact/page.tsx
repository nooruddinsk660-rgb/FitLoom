import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy/PolicyPage";
import { contactPolicy } from "@/domain/policies/content";

export const metadata: Metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

/** SUPPORT_EMAIL is set in the environment. Until it is, the page says so plainly rather than inventing an address. */
export default function Page() { return <PolicyPage policy={contactPolicy(process.env.SUPPORT_EMAIL?.trim() || undefined)} />; }
