import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { priceCart } from "@/domain/cart/pricing";
import { computeTotals } from "@/domain/checkout/totals";
import { CheckoutForm } from "./CheckoutForm";

const cart = priceCart([{ id: "i1", variantId: "v1", slug: "oxford", name: "Oxford Shirt", brand: "Tantu", size: "M", colour: "White", image: null, qty: 2, unitPricePaise: 129900, mrpPaise: 179900, taxPercent: 5, stock: 5, active: true }]);

describe("CheckoutForm", () => {
  it("shows the server-computed total on the pay button and every address field", () => {
    const out = html(<CheckoutForm cart={cart} totals={computeTotals(cart, { flatPaise: 0, freeAbovePaise: null })} defaults={null} />);
    expect(out).toContain("Pay ₹2,598"); expect(out).toContain("No charge"); expect(out).toContain("held for 15 minutes");
    for (const f of ["fullName", "phone", "pincode", "line1", "city", "state"]) expect(out).toContain(`name="${f}"`);
  });
  it("prefills the last used address", () => {
    const out = html(<CheckoutForm cart={cart} totals={computeTotals(cart, { flatPaise: 0, freeAbovePaise: null })} defaults={{ fullName: "Asha Rao", phone: "9876543210", line1: "12 Park Street", line2: null, city: "Kolkata", state: "West Bengal", pincode: "700016" }} />);
    expect(out).toContain('value="Asha Rao"'); expect(out).toContain('value="700016"');
  });
});
