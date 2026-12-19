import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = { title: "Sign in" };
export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <Container className="max-w-md py-16 md:py-24">
      <h1 className="text-4xl">Sign in</h1>
      <AuthForm mode="login" next={searchParams.next} />
    </Container>
  );
}
