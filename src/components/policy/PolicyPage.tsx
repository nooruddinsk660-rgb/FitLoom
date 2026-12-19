import { Container } from "@/components/ui/Container";
import { POLICIES_UPDATED, PROTOTYPE_NOTICE, type Policy } from "@/domain/policies/content";

export function PolicyPage({ policy }: { policy: Policy }) {
  return (
    <Container className="max-w-3xl py-12">
      <h1 className="text-4xl">{policy.title}</h1>
      <p className="mt-2 text-muted">{policy.summary}</p>
      <p role="note" className="mt-6 border border-line bg-paper p-4 text-sm">{PROTOTYPE_NOTICE}</p>
      <div className="mt-8 space-y-8">
        {policy.sections.map((s) => (
          <section key={s.heading} aria-labelledby={`h-${s.heading.replace(/\W+/g, "-").toLowerCase()}`}>
            <h2 id={`h-${s.heading.replace(/\W+/g, "-").toLowerCase()}`} className="text-2xl">{s.heading}</h2>
            {s.paragraphs?.map((p) => <p key={p} className="mt-2 leading-relaxed">{p}</p>)}
            {s.bullets && <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
          </section>
        ))}
      </div>
      <p className="mt-10 text-xs text-muted">Last updated {POLICIES_UPDATED}.</p>
    </Container>
  );
}
