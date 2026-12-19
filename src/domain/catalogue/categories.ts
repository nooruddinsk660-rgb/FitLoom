export const CATEGORIES = [
  { slug: "shirts", label: "Shirts" },
  { slug: "tshirts", label: "T-shirts and polos" },
  { slug: "kurtas", label: "Kurtas" },
  { slug: "trousers", label: "Trousers" },
] as const;
export const categoryLabel = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
