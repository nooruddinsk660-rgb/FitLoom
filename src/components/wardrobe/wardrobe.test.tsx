import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildWardrobe } from "@/domain/wardrobe/model";
import { WardrobeRoom } from "./WardrobeRoom";

describe("WardrobeRoom", () => {
  it("shows an honest empty rail when nothing is saved or owned", () => {
    const out = html(<WardrobeRoom data={buildWardrobe({ owned: [], wishlist: [], history: [] })} />);
    expect(out).toContain("Your rail is empty");
    expect(out).toContain("Browse the collection");
    expect(out).toContain("Everything (0)");
  });

  it("renders real items with honest fit outcome badges and counts", () => {
    const data = buildWardrobe({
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
          feedback: { outcome: "kept", note: "Fits cleanly" },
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
      history: [],
    });
    const out = html(<WardrobeRoom data={data} />);
    expect(out).toContain("Oxford Formal Shirt");
    expect(out).toContain("Cotton Pique Polo");
    expect(out).toContain("Fits well");
    expect(out).toContain("Saved");
    expect(out).toContain("Owned (1)");
    expect(out).toContain("Wishlist (1)");
  });
});
