import { describeAudit, formatWhen } from "@/domain/memory-controls/model";

/** What was remembered, changed or erased, and why. Shown so memory is never hidden machinery. */
export function ActivityPanel({ rows }: { rows: { action: string; summary: string; createdAt: Date | string }[] }) {
  if (rows.length === 0) return <p className="border border-line bg-paper p-6 text-sm text-muted">No activity yet. Saves, corrections and erasures will be listed here.</p>;
  return (
    <ol aria-label="Memory activity" className="divide-y divide-line border-y border-line">
      {rows.map((r, i) => {
        const a = describeAudit(r);
        return (
          <li key={`${a.at}-${i}`} className="py-3 text-sm">
            <div className="flex justify-between gap-4"><span className="font-medium">{a.label}</span><time dateTime={a.at} className="shrink-0 text-muted">{formatWhen(a.at)}</time></div>
            {a.detail && <p className="mt-1">{a.detail}</p>}
            {a.why && <p className="mt-1 text-muted">{a.why}</p>}
          </li>
        );
      })}
    </ol>
  );
}
