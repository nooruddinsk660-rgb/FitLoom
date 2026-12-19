import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy/PolicyPage";
import { POLICIES } from "@/domain/policies/content";

export const metadata: Metadata = { title: POLICIES["return-policy"].title };
export default function Page() { return <PolicyPage policy={POLICIES["return-policy"]} />; }
