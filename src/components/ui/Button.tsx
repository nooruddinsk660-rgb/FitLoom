import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
const styles: Record<Variant, string> = {
  primary: "bg-claret text-paper hover:bg-claret-dark",
  secondary: "border border-ink text-ink hover:bg-ink hover:text-paper",
  ghost: "text-ink hover:bg-ink/5",
};
const base = "inline-flex h-11 items-center justify-center gap-2 px-6 text-[0.95rem] font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; href?: string; children: ReactNode }

export function Button({ variant = "primary", href, className, children, ...rest }: Props) {
  const cls = cn(base, styles[variant], className);
  return href ? <Link href={href} className={cls}>{children}</Link> : <button className={cls} {...rest}>{children}</button>;
}
