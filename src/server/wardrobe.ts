import { db } from "@/lib/db";
import { buildWardrobe, type WardrobeView } from "@/domain/wardrobe/model";

/**
 * Loads the signed-in shopper's real Wardrobe Room data directly from Postgres.
 * Strictly scoped to `userId` — never invents items or outcomes.
 */
export async function getWardrobeForUser(userId: string): Promise<WardrobeView> {
  const [orders, wishlist, history] = await Promise.all([
    db.order.findMany({
      where: { userId, status: "PAID" },
      orderBy: { createdAt: "desc" },
      include: { items: { include: { feedback: true } } },
    }),
    db.wishlistItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: { variants: { where: { status: "ACTIVE" } } },
        },
      },
    }),
    db.fitFeedback.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const slugs = [...new Set(orders.flatMap((o) => o.items.map((i) => i.slug)).filter(Boolean))];
  const products = slugs.length
    ? await db.product.findMany({ where: { slug: { in: slugs } }, select: { slug: true, images: true } })
    : [];
  const imageBySlug = new Map(products.map((p) => [p.slug, p.images[0] ?? null]));

  return buildWardrobe({
    owned: orders.flatMap((o) =>
      o.items.map((item) => ({
        id: item.id,
        orderId: o.id,
        slug: item.slug,
        productName: item.productName,
        brand: item.brand,
        size: item.size,
        colour: item.colour,
        createdAt: o.createdAt,
        image: item.slug ? imageBySlug.get(item.slug) ?? null : null,
        feedback: item.feedback ? { outcome: item.feedback.outcome, note: item.feedback.note } : null,
      }))
    ),
    wishlist: wishlist.map((w) => {
      const variants = w.product.variants;
      const primary = variants.find((v) => v.stock > 0) ?? variants[0];
      return {
        id: w.id,
        productSlug: w.product.slug,
        name: w.product.name,
        brand: w.product.brand,
        colour: primary?.colour ?? null,
        image: w.product.images[0] ?? null,
        inStock: variants.some((v) => v.stock > 0),
        createdAt: w.createdAt,
      };
    }),
    history: history.map((h) => ({
      id: h.id,
      orderItemId: h.orderItemId,
      brand: h.brand,
      size: h.size,
      outcome: h.outcome,
      note: h.note,
      productSlug: h.productSlug,
      createdAt: h.createdAt,
    })),
  });
}
