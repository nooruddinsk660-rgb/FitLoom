export function StarRating({ value, className = "" }: { value: number; className?: string }) {
  const full = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className={`tracking-wide text-claret ${className}`}>
      {"★".repeat(full)}<span className="text-line">{"★".repeat(5 - full)}</span>
    </span>
  );
}
