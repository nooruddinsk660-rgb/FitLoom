import { db } from "@/lib/db";
import { effectivePricePaise, toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { priceCart, type CartLineInput, type CartView } from "@/domain/cart/pricing";
import { checkQuantity } from "@/domain/cart/rules";
import { jsonError } from "./http";
import { withCoupon } from "./coupons";
import { getLowStockThreshold } from "./settings";

const itemInclude = { variant: { include: { product: true } } } as const;
const MAX_WISHLIST = 200;

function toInput(i: any): CartLineInput {
  const v = i.variant, p = v.product;
  return { id: i.id, variantId: v.id, slug: p.slug, name: p.name, brand: p.brand, size: v.size, colour: v.colour, image: p.images[0] ?? null,
    qty: i.qty, unitPricePaise: effectivePricePaise(p, v), mrpPaise: p.mrpPaise, taxPercent: p.taxPercent, stock: v.stock,
    active: v.status === "ACTIVE" && p.status === "ACTIVE" };
}

export async function getCart(userId: string): Promise<CartView> {
  const cart = await db.cart.findUnique({ where: { userId }, include: { items: { orderBy: { createdAt: "asc" }, include: itemInclude } } });
  const view = priceCart((cart?.items ?? []).map(toInput));
  return cart?.couponCode ? withCoupon(userId, cart.couponCode, view) : view;
}

export async function getCartCount(userId: string): Promise<number> {
  const r = await db.cartItem.aggregate({ where: { cart: { userId } }, _sum: { qty: true } });
  return r._sum.qty ?? 0;
}

export async function addToCart(userId: string, variantId: string, qty: number): Promise<CartView> {
  const [variant, cart] = await Promise.all([
    db.variant.findUnique({ where: { id: variantId }, include: { product: { select: { status: true } } } }),
    db.cart.upsert({ where: { userId }, create: { userId }, update: {}, include: { items: true } }),
  ]);
  const existing = cart.items.find((i) => i.variantId === variantId);
  const check = checkQuantity({ variant: variant && { stock: variant.stock, active: variant.status === "ACTIVE" && variant.product.status === "ACTIVE" },
    existingQty: existing?.qty ?? 0, add: qty, lineCount: cart.items.length, isNewLine: !existing });
  if (!check.ok) throw jsonError(check.status, check.message);
  await db.cartItem.upsert({ where: { cartId_variantId: { cartId: cart.id, variantId } }, create: { cartId: cart.id, variantId, qty: check.qty }, update: { qty: check.qty } });
  return getCart(userId);
}

/** Stock is checked again at checkout; this keeps the bag honest while shopping. */
export async function setQuantity(userId: string, itemId: string, qty: number): Promise<CartView> {
  const item = await db.cartItem.findFirst({ where: { id: itemId, cart: { userId } }, include: itemInclude });
  if (!item) throw jsonError(404, "Item not found in your bag.");
  const v = item.variant;
  const check = checkQuantity({ variant: { stock: v.stock, active: v.status === "ACTIVE" && v.product.status === "ACTIVE" }, existingQty: 0, add: qty, lineCount: 0, isNewLine: false });
  if (!check.ok) throw jsonError(check.status, check.message);
  await db.cartItem.update({ where: { id: itemId }, data: { qty: check.qty } });
  return getCart(userId);
}

/** Ownership is part of the query, so one shopper can never touch another's bag. */
export async function removeItem(userId: string, itemId: string): Promise<CartView> {
  await db.cartItem.deleteMany({ where: { id: itemId, cart: { userId } } });
  return getCart(userId);
}

const productInclude = { variants: { where: { status: "ACTIVE" as const }, orderBy: [{ sizeOrder: "asc" as const }, { colour: "asc" as const }] }, seller: true };

export async function getWishlist(userId: string) {
  const rows = await db.wishlistItem.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { product: { include: productInclude } } });
  const lowAt = await getLowStockThreshold();
  return rows.filter((w) => w.product.status === "ACTIVE").map((w) => toPublicProduct(w.product as unknown as ProductRow, lowAt));
}

export async function addWishlist(userId: string, productId: string) {
  if (!(await db.product.findFirst({ where: { id: productId, status: "ACTIVE" }, select: { id: true } }))) throw jsonError(404, "Product not found.");
  if ((await db.wishlistItem.count({ where: { userId } })) >= MAX_WISHLIST) throw jsonError(400, "Your wishlist is full.");
  await db.wishlistItem.upsert({ where: { userId_productId: { userId, productId } }, create: { userId, productId }, update: {} });
}
export const removeWishlist = (userId: string, productId: string) => db.wishlistItem.deleteMany({ where: { userId, productId } });
export const isWishlisted = async (userId: string, productId: string) => !!(await db.wishlistItem.findUnique({ where: { userId_productId: { userId, productId } }, select: { id: true } }));
