import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = { title: "Create your account" };
export default function SignupPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <Container className="max-w-md py-16 md:py-24">
      <h1 className="text-4xl">Create your account</h1>
      <AuthForm mode="signup" next={searchParams.next} />
    </Container>
  );
}
