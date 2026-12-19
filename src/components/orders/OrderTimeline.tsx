import { formatWhen } from "@/domain/memory-controls/model";

/** The order's story in time order. Admins also see internal notes, marked as such. */
export function OrderTimeline({ events, showInternal = false }: { events: { id: string; note: string; at: string; visible?: boolean }[]; showInternal?: boolean }) {
  if (events.length === 0) return null;
  return (
    <ol aria-label="Order history" className="mt-6 space-y-3 border-l border-line pl-4 text-sm">
      {events.map((e) => (
        <li key={e.id}>
          <p>{e.note}{showInternal && e.visible === false && <span className="ml-2 text-xs text-muted">Internal</span>}</p>
          <time dateTime={e.at} className="text-xs text-muted">{formatWhen(e.at)}</time>
        </li>
      ))}
    </ol>
  );
}
