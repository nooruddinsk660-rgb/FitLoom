import type { Metadata } from "next";
import { ConsentToggle } from "@/components/passport/ConsentToggle";
import { HistoryManager } from "@/components/passport/HistoryManager";
import { PassportForm } from "@/components/passport/PassportForm";
import { Container } from "@/components/ui/Container";
import { MEASURES } from "@/domain/fit-passport/model";
import { getFacets } from "@/server/catalogue";
import { getConsent, getProfile, listHistory } from "@/server/fit-passport";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Fit Passport" };
export const dynamic = "force-dynamic";

export default async function FitPassportPage() {
  const session = await getSession(); // middleware guarantees a session
  const userId = session!.sub;
  const [profile, history, consent, facets] = await Promise.all([getProfile(userId), listHistory(userId), getConsent(userId), getFacets()]);
  const measured = MEASURES.filter(([k]) => profile[k] != null).length;
  const overview = [
    ["Preferred fit", profile.preferredFit ?? "Not set"],
    ["Measurements", `${measured} of ${MEASURES.length}`],
    ["Purchases noted", String(history.length)],
    ["Memory", consent ? "On" : "Off"],
  ];
  return (
    <Container className="max-w-3xl py-12 md:py-16">
      <h1 className="text-4xl md:text-6xl">Your Fit Passport</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">What FitLoom knows about how you like clothes to fit. Everything here is yours to edit.</p>
      <dl className="mt-8 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
        {overview.map(([k, v]) => <div key={k} className="bg-paper p-4"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 font-serif text-xl capitalize">{v}</dd></div>)}
      </dl>
      <div className="mt-14 space-y-14">
        <PassportForm profile={profile} brandOptions={facets.brands} />
        <HistoryManager initial={history} />
        <ConsentToggle initial={consent} />
      </div>
    </Container>
  );
}
