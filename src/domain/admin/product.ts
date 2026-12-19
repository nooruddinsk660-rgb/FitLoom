import { z } from "zod";
import { CATEGORIES } from "@/domain/catalogue/categories";

export const PRODUCT_STATUSES = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;
export const GST_SLABS = [0, 5, 12, 18, 28] as const;
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
export const variantKey = (size: string, colour: string) => `${size.trim().toLowerCase()}|${colour.trim().toLowerCase()}`;

const blank = (v: unknown) => (v === "" || v === undefined ? null : v);
const num = (min: number, max: number) => z.preprocess(blank, z.coerce.number().min(min).max(max).nullable());
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).nullable());
const rupees = z.coerce.number({ invalid_type_error: "Enter an amount in rupees." }).min(1, "Must be at least 1 rupee.").max(1_000_000).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most two decimals.");
const toPaise = (r: number) => Math.round(r * 100);
const httpsUrl = z.string().trim().max(500).url("Enter a valid link.").refine((u) => u.startsWith("https://"), "Image links must start with https://");

export const VariantInput = z.object({
  id: z.string().max(40).optional(),
  sku: z.string().trim().min(3, "SKU needs at least 3 characters.").max(40).regex(/^[A-Za-z0-9._-]+$/, "SKU: letters, numbers, dot, dash, underscore."),
  size: z.string().trim().min(1, "Enter a size.").max(10), sizeOrder: z.coerce.number().int().min(-5).max(30),
  colour: z.string().trim().min(2, "Enter a colour.").max(30), stock: z.coerce.number().int().min(0).max(100_000),
  priceOverride: z.preprocess(blank, rupees.nullable()),
  chestCm: num(40, 200), shoulderCm: num(25, 80), lengthCm: num(30, 200), sleeveCm: num(10, 100),
  status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
});

export const ProductInput = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes.").max(80),
  brand: z.string().trim().min(1, "Enter a brand.").max(60),
  category: z.string().refine((c) => CATEGORIES.some((x) => x.slug === c), "Choose a category."),
  subcategory: text(40), description: z.string().trim().max(2000).default(""),
  fabric: z.string().trim().min(2, "Enter the fabric.").max(120), cut: z.enum(["slim", "regular", "relaxed"]), care: z.string().trim().max(300).default(""),
  stretch: z.coerce.number().min(0).max(1), mrp: rupees, price: rupees, taxPercent: z.coerce.number().refine((n) => (GST_SLABS as readonly number[]).includes(n), "Choose a tax rate: 0, 5, 12, 18 or 28."),
  images: z.array(httpsUrl).max(8, "Up to 8 images."), status: z.enum(PRODUCT_STATUSES), sellerId: text(40),
  variants: z.array(VariantInput).min(1, "Add at least one variant.").max(60),
}).superRefine((v, ctx) => {
  if (v.price > v.mrp) ctx.addIssue({ code: "custom", path: ["price"], message: "Selling price cannot be higher than the MRP." });
  const skus = new Set<string>(), keys = new Set<string>();
  v.variants.forEach((x, i) => {
    if (skus.has(x.sku.toLowerCase())) ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: `SKU ${x.sku} is used twice.` });
    skus.add(x.sku.toLowerCase());
    const k = variantKey(x.size, x.colour);
    if (keys.has(k)) ctx.addIssue({ code: "custom", path: ["variants", i, "size"], message: `${x.size} in ${x.colour} is listed twice.` });
    keys.add(k);
    if (x.priceOverride != null && x.priceOverride > v.mrp) ctx.addIssue({ code: "custom", path: ["variants", i, "priceOverride"], message: "A variant price cannot exceed the MRP." });
  });
  if (v.status === "ACTIVE" && !v.variants.some((x) => x.status === "ACTIVE")) ctx.addIssue({ code: "custom", path: ["variants"], message: "An active product needs at least one active variant." });
}).transform((v) => ({
  product: { slug: v.slug, name: v.name, brand: v.brand, category: v.category, subcategory: v.subcategory, description: v.description, fabric: v.fabric, cut: v.cut, care: v.care,
    stretch: v.stretch, mrpPaise: toPaise(v.mrp), pricePaise: toPaise(v.price), taxPercent: v.taxPercent, images: v.images, status: v.status, sellerId: v.sellerId },
  variants: v.variants.map(({ priceOverride, ...x }) => ({ ...x, priceOverridePaise: priceOverride == null ? null : toPaise(priceOverride) })),
}));
export type ParsedProduct = z.infer<typeof ProductInput>;
export type ProductData = ParsedProduct["product"];
export type VariantData = Omit<ParsedProduct["variants"][number], "id">;

export const INVENTORY_FILTERS = ["all", "low", "out"] as const;
export const LOW_STOCK = 3;
export const InventoryQuery = z.object({ filter: z.enum(INVENTORY_FILTERS).default("all"), q: z.string().trim().max(60).optional(), page: z.coerce.number().int().min(1).max(500).default(1) });
export const ProductListQuery = z.object({ status: z.enum(["all", ...PRODUCT_STATUSES]).default("all"), q: z.string().trim().max(60).optional(), page: z.coerce.number().int().min(1).max(500).default(1) });
export const ReviewQueueQuery = z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING"), page: z.coerce.number().int().min(1).default(1) });

export const ADMIN_NAV = [["Dashboard", "/admin"], ["Orders", "/admin/orders"], ["Products", "/admin/products"], ["Inventory", "/admin/inventory"], ["Customers", "/admin/customers"], ["Reviews", "/admin/reviews"], ["Coupons", "/admin/coupons"], ["Settings", "/admin/settings"]] as const;
export const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
