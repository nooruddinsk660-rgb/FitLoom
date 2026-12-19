import type { Metadata } from "next";
import { ConsentToggle } from "@/components/passport/ConsentToggle";
import { HistoryManager } from "@/components/passport/HistoryManager";
import { PassportForm } from "@/components/passport/PassportForm";
import { Container } from "@/components/ui/Container";
import { getFacets } from "@/server/catalogue";
import { getConsent, getProfile, listHistory } from "@/server/fit-passport";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Fit Passport" };
export const dynamic = "force-dynamic";

export default async function FitPassportPage() {
  const session = await getSession(); // middleware guarantees a session
  const userId = session!.sub;
  const [profile, history, consent, facets] = await Promise.all([getProfile(userId), listHistory(userId), getConsent(userId), getFacets()]);
  return (
    <Container className="max-w-3xl py-12 md:py-16">
      <h1 className="text-4xl md:text-6xl">Your Fit Passport</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">What FitLoom knows about how you like clothes to fit. Everything here is yours to edit.</p>
      <div className="mt-8 space-y-14">
        <PassportForm profile={profile} brandOptions={facets.brands} historyCount={history.length} consent={consent} />
        <HistoryManager initial={history} />
        <ConsentToggle initial={consent} />
      </div>
    </Container>
  );
}
