import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InventoryTable } from "./InventoryTable";
import { ProductForm } from "./ProductForm";
import { ReviewQueue } from "./ReviewQueue";
import { ADMIN_NAV, money } from "@/domain/admin/product";

const sellers = [{ id: "s1", name: "FitLoom Demo Seller", verified: false }];
const initial = { name: "Oxford Shirt", slug: "oxford-shirt", brand: "Tantu", category: "shirts", subcategory: "", description: "Nice.", fabric: "Cotton", cut: "regular", care: "", stretch: 0, mrp: 1799, price: 1299, taxPercent: 5,
  images: ["https://cdn.example.com/a.jpg", "https://cdn.example.com/b.jpg"], status: "ACTIVE", sellerId: "s1",
  variants: [{ id: "v1", sku: "TAN-1", size: "M", sizeOrder: 1, colour: "White", stock: 4, priceOverride: "", chestCm: 106, shoulderCm: 44, lengthCm: 72, sleeveCm: 63.5, status: "ACTIVE" }] };

describe("ProductForm", () => {
  it("starts a new product as a draft with one blank variant and the https-only image rule", () => {
    const out = html(<ProductForm mode="new" initial={null} sellers={sellers} />);
    expect(out).toContain("Create product"); expect(out).toContain("https only"); expect(out).toContain('aria-label="SKU 1"'); expect(out).toContain("Add variant"); expect(out).toMatch(/<option value="DRAFT" selected/);
  });
  it("loads an existing product, its images one per line and its variants", () => {
    const out = html(<ProductForm mode="edit" id="p1" initial={initial} sellers={sellers} archivedVariants={2} />);
    expect(out).toContain('value="Oxford Shirt"'); expect(out).toContain("https://cdn.example.com/a.jpg\nhttps://cdn.example.com/b.jpg"); expect(out).toContain('value="TAN-1"'); expect(out).toContain("Save changes");
    expect(out).toContain("2 archived variant(s) are hidden"); expect(out).toContain("(not verified)");
  });
});

describe("InventoryTable", () => {
  const items = [{ id: "a", sku: "SKU-OUT", size: "M", colour: "White", stock: 0, product: { id: "p1", name: "Oxford", brand: "Tantu", status: "ACTIVE" } },
    { id: "b", sku: "SKU-LOW", size: "L", colour: "Navy", stock: 2, product: { id: "p1", name: "Oxford", brand: "Tantu", status: "ACTIVE" } },
    { id: "c", sku: "SKU-OK", size: "XL", colour: "Navy", stock: 20, product: { id: "p2", name: "Draft tee", brand: "Rangrez", status: "DRAFT" } }];
  it("flags out of stock and low stock, and cannot go below zero", () => {
    const out = html(<InventoryTable items={items} />);
    expect(out).toContain(">Out<"); expect(out).toContain(">Low<"); expect(out).toContain("Rangrez, draft");
    expect(out).toMatch(/aria-label="Remove one from SKU-OUT" disabled=""/); expect(out).not.toMatch(/aria-label="Remove one from SKU-OK" disabled=""/);
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Set</); // nothing typed yet
  });
  it("has an empty state", () => expect(html(<InventoryTable items={[]} />)).toContain("No variants match"));
});

describe("ReviewQueue", () => {
  const item = { id: "r1", product: { name: "Oxford", slug: "oxford" }, rating: 2, title: "Meh", body: "visit www.x.shop", displayName: "Asha R.", flags: ["contains a link"], reports: 3, createdAt: "2026-12-10T00:00:00Z" };
  it("shows why a review was held and offers approve and reject", () => {
    const out = html(<ReviewQueue status="PENDING" items={[item]} />);
    expect(out).toContain("Held because it contains a link"); expect(out).toContain("3 shopper reports"); expect(out).toContain(">Approve<"); expect(out).toContain(">Reject<");
  });
  it("lets published reviews be unpublished and rejected ones restored", () => {
    expect(html(<ReviewQueue status="APPROVED" items={[item]} />)).toContain("Unpublish");
    const rej = html(<ReviewQueue status="REJECTED" items={[item]} />); expect(rej).toContain(">Approve<"); expect(rej).not.toContain(">Reject<");
  });
  it("has empty states", () => { expect(html(<ReviewQueue status="PENDING" items={[]} />)).toContain("Nothing is waiting for approval"); });
});

describe("admin helpers", () => {
  it("lists the workspace sections and formats money", () => { expect(ADMIN_NAV.map(([l]) => l)).toEqual(["Dashboard", "Orders", "Products", "Inventory", "Customers", "Reviews", "Coupons", "Settings"]); expect(money(129900)).toBe("₹1,299"); });
});
