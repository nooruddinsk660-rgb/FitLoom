import { cn } from "@/lib/cn";
import { colourHex, readableOn } from "@/lib/colours";
import { categoryLabel } from "@/domain/catalogue/categories";
import type { PublicProduct } from "@/domain/catalogue/mappers";

/** Shows the real photo when one exists. Otherwise an honest placeholder tinted with the product's colour. */
export function ProductImage({ product, className }: { product: PublicProduct; className?: string }) {
  const src = product.images[0];
  if (src) return <img src={src} alt={product.name} loading="lazy" className={cn("aspect-[4/5] w-full bg-line object-cover", className)} />;
  const colour = (product.variants.find((v) => v.inStock) ?? product.variants[0])?.colour ?? "";
  const bg = colourHex(colour);
  return (
    <div role="img" aria-label={`${product.name}, photo not added yet`} style={{ backgroundColor: bg }}
      className={cn("flex aspect-[4/5] w-full flex-col justify-end p-4", readableOn(bg) === "paper" ? "text-paper" : "text-ink", className)}>
      <span className="font-serif text-xl leading-tight">{product.brand}</span>
      <span className="text-sm">{categoryLabel(product.category)}</span>
    </div>
  );
}
