/** DEMO catalogue. Brands are fictional and every product is flagged isDemo. Demo studio imagery lives in public/images/products/. */
const SIZES = ["S", "M", "L", "XL", "XXL"];
// [slug, name, brand, category, subcategory, cut, fabric, stretch, mrp, price, colours, chestBase, shoulderBase, chestOffset]
type Row = [string, string, string, string, string, "slim" | "regular" | "relaxed", string, number, number, number, string[], number | null, number | null, number];
const ROWS: Row[] = [
  ["oxford-formal-shirt", "Oxford Formal Shirt", "Tantu", "shirts", "formal", "regular", "100% cotton oxford", 0, 1799, 1299, ["White", "Sky Blue"], 100, 42, 0],
  ["linen-casual-shirt", "Linen Casual Shirt", "Nilgiri Basics", "shirts", "casual", "relaxed", "100% linen", 0, 2199, 1499, ["Sand", "Olive"], 100, 42, 2],
  ["slim-poplin-shirt", "Slim Poplin Shirt", "Southline", "shirts", "formal", "slim", "97% cotton, 3% elastane", 0.4, 1699, 1199, ["White", "Navy"], 100, 42, -2],
  ["stretch-office-shirt", "Stretch Office Shirt", "Rangrez", "shirts", "formal", "regular", "Cotton blend with stretch", 0.3, 1599, 1399, ["Light Grey", "Blue Stripe"], 100, 42, 0],
  ["terracotta-camp-shirt", "Terracotta Camp-Collar Shirt", "Rangrez", "shirts", "casual", "relaxed", "100% breathable linen", 0, 2299, 1699, ["Maroon", "Sand"], 100, 42, 2],
  ["olive-overshirt", "Heritage Olive Linen Shirt", "Southline", "shirts", "smart-casual", "regular", "Heavyweight slub linen", 0.1, 2799, 1999, ["Olive", "Charcoal"], 100, 42, 1],
  ["sky-mandarin-shirt", "Handloom Mandarin Shirt", "Tantu", "shirts", "smart-casual", "regular", "100% handloom chambray", 0, 1999, 1499, ["Sky Blue", "White"], 100, 42, 0],
  ["cotton-kurta", "Everyday Cotton Kurta", "Kora", "kurtas", "everyday", "regular", "100% cotton", 0, 1899, 1399, ["Indigo", "Off White"], 104, 43, 0],
  ["linen-blend-kurta", "Linen Blend Kurta", "Kora", "kurtas", "festive", "relaxed", "Linen cotton blend", 0, 2499, 1899, ["Maroon", "Forest"], 104, 43, 2],
  ["saffron-festive-kurta", "Ochre Silk-Blend Kurta", "Kora", "kurtas", "festive", "regular", "Cotton silk blend", 0, 3299, 2499, ["Sand", "Off White"], 104, 43, 0],
  ["emerald-short-kurta", "Emerald Handloom Kurta", "Tantu", "kurtas", "everyday", "slim", "100% slub cotton", 0, 1999, 1499, ["Forest", "Indigo"], 104, 43, -2],
  ["pleated-chinos", "Pleated Chinos", "Southline", "trousers", "formal", "regular", "Cotton twill with stretch", 0.2, 1999, 1499, ["Khaki", "Charcoal"], null, null, 0],
  ["charcoal-wool-trousers", "Tailored Charcoal Trousers", "Southline", "trousers", "formal", "slim", "Wool cotton blend", 0.15, 3499, 2599, ["Charcoal", "Navy"], null, null, 0],
  ["olive-relaxed-chinos", "Moss Olive Pleated Trousers", "Nilgiri Basics", "trousers", "casual", "relaxed", "Brushed cotton twill", 0.2, 2299, 1699, ["Olive", "Khaki"], null, null, 0],
  ["cotton-crew-tee", "Cotton Crew Tee", "Nilgiri Basics", "tshirts", "basics", "regular", "100% cotton jersey", 0.1, 799, 599, ["Black", "White", "Heather Grey"], 94, 40, 0],
  ["oversized-tee", "Oversized Tee", "Rangrez", "tshirts", "streetwear", "relaxed", "100% cotton", 0, 999, 799, ["Off White", "Charcoal"], 94, 40, 6],
  ["pique-polo", "Cotton Pique Polo", "Tantu", "tshirts", "polo", "regular", "Cotton pique", 0.1, 1399, 999, ["Navy", "Bottle Green"], 94, 40, 0],
  ["wine-merino-polo", "Oxblood Knit Polo", "Tantu", "tshirts", "polo", "slim", "Fine knit cotton modal", 0.25, 1999, 1499, ["Maroon", "Black"], 94, 40, -1],
];
// Demo sleeve lengths (shoulder seam to cuff, cm): long sleeve for shirts and kurtas, short for tees. Trousers have none.
const SLEEVE: Record<string, [number, number] | undefined> = { shirts: [61, 1.5], kurtas: [57, 1.5], tshirts: [21, 1] };
const code = (s: string) => s.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();

export function buildCatalogue() {
  return ROWS.map(([slug, name, brand, category, subcategory, cut, fabric, stretch, mrp, price, colours, chest, shoulder, off], i) => ({
    slug, name, brand, category, subcategory, cut, fabric, stretch,
    description: `${name} by ${brand}. Demo product for FitLoom.`,
    care: "Machine wash cold. Do not bleach. Warm iron.",
    mrpPaise: mrp * 100, pricePaise: price * 100, taxPercent: 5, images: [`/images/products/${slug}.jpg`], isDemo: true,
    variants: colours.flatMap((colour, c) => SIZES.map((size, s) => ({
      sku: `${code(brand)}-${slug.toUpperCase().replace(/-/g, "").slice(0, 8)}-${code(colour)}-${size}`,
      size, sizeOrder: s, colour,
      stock: (i * 7 + c * 3 + s * 5) % 9, // deterministic; some sizes are intentionally out of stock
      chestCm: chest == null ? null : chest + 6 * s + off,
      shoulderCm: shoulder == null ? null : shoulder + 2 * s,
      lengthCm: category === "trousers" ? 100 + s : 68 + 2 * s,
      sleeveCm: SLEEVE[category] ? SLEEVE[category]![0] + SLEEVE[category]![1] * s : null,
    }))),
  }));
}
