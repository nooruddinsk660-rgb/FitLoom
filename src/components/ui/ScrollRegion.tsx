import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A wide table that scrolls sideways. Keyboard users can focus it and scroll with the arrow keys, and screen readers hear what it is. */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <div role="region" aria-label={label} tabIndex={0} className={cn("overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-claret", className)}>{children}</div>;
}
