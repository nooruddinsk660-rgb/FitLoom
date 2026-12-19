import { describe, expect, it } from "vitest";
import { buildWardrobe, filterWardrobe } from "./model";

describe("buildWardrobe", () => {
  it("returns an empty wardrobe when there is no real data", () => {
    const out = buildWardrobe({ owned: [], wishlist: [], history: [] });
    expect(out.items).toEqual([]);
    expect(out.summary).toEqual({ total: 0, owned: 0, wishlist: 0, history: 0, kept: 0, tight: 0, loose: 0 });
  });

  it("merges owned, wishlist and standalone history without double-counting order-linked feedback", () => {
    const out = buildWardrobe({
      owned: [
        {
          id: "oi1",
          orderId: "ord1",
          slug: "oxford-formal-shirt",
          productName: "Oxford Formal Shirt",
          brand: "Tantu",
          size: "M",
          colour: "White",
          createdAt: "2026-12-10T10:00:00Z",
          image: "/images/products/oxford-formal-shirt.jpg",
          feedback: { outcome: "kept", note: "Crisp shoulders" },
        },
      ],
      wishlist: [
        {
          id: "w1",
          productSlug: "pique-polo",
          name: "Cotton Pique Polo",
          brand: "Tantu",
          colour: "Bottle Green",
          image: "/images/products/pique-polo.jpg",
          inStock: true,
          createdAt: "2026-12-12T10:00:00Z",
        },
      ],
      history: [
        // Order-linked — must NOT be duplicated as a separate history entry
        { id: "h1", orderItemId: "oi1", brand: "Tantu", size: "M", outcome: "kept", note: "dup", productSlug: "oxford-formal-shirt", createdAt: "2026-12-10T12:00:00Z" },
        // Standalone self-reported entry
        { id: "h2", orderItemId: null, brand: "Nilgiri Basics", size: "L", outcome: "too_tight", note: "Chest snug", productSlug: null, createdAt: "2026-12-11T10:00:00Z" },
      ],
    });

    expect(out.summary).toEqual({ total: 3, owned: 1, wishlist: 1, history: 1, kept: 1, tight: 1, loose: 0 });
    expect(out.items.map((i) => i.id)).toEqual(["wish:w1", "hist:h2", "owned:oi1"]);
    expect(filterWardrobe(out.items, "owned")).toHaveLength(1);
    expect(filterWardrobe(out.items, "wishlist")).toHaveLength(1);
    expect(filterWardrobe(out.items, "history")).toHaveLength(1);
    expect(filterWardrobe(out.items, "all")).toHaveLength(3);
  });
});
