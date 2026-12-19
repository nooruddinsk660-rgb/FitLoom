import { inr } from "@/lib/cn";
import type { ShippingConfig } from "@/domain/checkout/totals";

export interface PolicySection { heading: string; paragraphs?: string[]; bullets?: string[] }
export interface Policy { slug: string; title: string; summary: string; sections: PolicySection[] }

export const POLICIES_UPDATED = "16 December 2026";
/** Shown on every policy page. Edit this one line when FitLoom stops being a prototype. */
export const PROTOTYPE_NOTICE = "FitLoom is a prototype built for the Studio1 Buildathon 2026. Checkout runs in payment test mode, so no real money moves and no goods are shipped. These pages describe how FitLoom is built to work.";

// Business terms below (return window, refund time, report time) are proposed defaults. The founder owns them: change them here before launch.
const RETURN_DAYS = 7, REFUND_DAYS = "5 to 7 business days", DEFECT_HOURS = 48;

export const shippingPolicy = (c: ShippingConfig): Policy => ({
  slug: "shipping-policy", title: "Shipping policy", summary: "What delivery costs, where we deliver, and how you follow your order.",
  sections: [
    { heading: "What it costs", paragraphs: [
      c.flatPaise === 0 ? "Shipping is currently free on every order."
        : c.freeAbovePaise != null ? `Shipping is a flat ${inr(c.flatPaise)} per order, and free when the items in your bag come to ${inr(c.freeAbovePaise)} or more after any discount code.`
        : `Shipping is a flat ${inr(c.flatPaise)} per order.`,
      "The fee is set by us on the server and shown in your bag summary and at checkout before you pay. Prices already include tax, and the tax included is shown on every order." ] },
    { heading: "Where we deliver", paragraphs: ["Delivery is to addresses in India. Checkout accepts Indian states and six-digit pincodes only."] },
    { heading: "Following your order", bullets: [
      "Your order page shows each step as our team records it: paid, shipped, delivered.",
      "We do not show a delivery date yet, because we have no courier integration. We will not invent one.",
      "Fit feedback and reviews open only once an order is marked delivered." ] },
    { heading: "Stock and payment holds", paragraphs: ["When you start paying, we hold your items for 15 minutes. If you do not finish, the hold is released. If a payment still arrives after that, we take the stock back if it is available, or refund you automatically if it is not."] },
  ],
});

export const contactPolicy = (email?: string): Policy => ({
  slug: "contact", title: "Contact", summary: "How to reach us about an order, a return or your data.",
  sections: [
    { heading: "Write to us", paragraphs: [email ? `Email ${email}. Please include your order number if you have one.` : "A support address has not been set for this site yet. Until it is, use the details in the Buildathon submission."] },
    { heading: "What we can help with", bullets: ["Order, payment or delivery questions", "Returns and exchanges (see the returns policy)", "Correcting or erasing what FitLoom remembers about you. You can also do this yourself at any time in Memory and privacy."] },
  ],
});

export const POLICIES: Record<"return-policy" | "privacy-policy" | "terms" | "about", Policy> = {
  "return-policy": {
    slug: "return-policy", title: "Returns and exchanges", summary: "What you can send back, how, and when you are refunded.",
    sections: [
      { heading: "Returning an item", bullets: [
        `You can ask to return an item within ${RETURN_DAYS} days of delivery. The delivery date is the one recorded on your order.`,
        "The item must be unworn, unwashed and have its tags attached.",
        `If an item arrives damaged or is not what you ordered, tell us within ${DEFECT_HOURS} hours of delivery and we will arrange a replacement or a refund.` ] },
      { heading: "How to ask", paragraphs: ["Returns are not self-service yet. Write to us from the Contact page with your order number and the item. A returns flow inside your order page is on our roadmap."] },
      { heading: "Refunds", bullets: [
        "Refunds go back to the payment method you used, through Razorpay.",
        `We refund within ${REFUND_DAYS} of receiving and checking the item.`,
        "If you used a discount code, the refund is for what you actually paid." ] },
      { heading: "Exchanges", paragraphs: ["Size exchanges are subject to stock. If your size is gone we will refund instead."] },
      { heading: "Fit feedback is not a return", paragraphs: ["Telling FitLoom that something fit tight or loose helps it suggest better sizes next time. It does not start a return."] },
    ],
  },
  "privacy-policy": {
    slug: "privacy-policy", title: "Privacy policy", summary: "What FitLoom keeps, what it never keeps, and how you control it.",
    sections: [
      { heading: "What we keep", bullets: [
        "Your account: name, email and a password stored only as a salted hash, never as text.",
        "Your Fit Passport: preferences, and measurements and past purchases only if you choose to type them in.",
        "Your bag, wishlist, reviews and fit feedback.",
        "Your orders and delivery addresses, which we need to fulfil and account for them.",
        "For payments, Razorpay handles your card or UPI details. We keep only the payment id and amount, never card numbers." ] },
      { heading: "What we never do", bullets: [
        "We do not scan bodies, infer measurements from photos or use biometrics. Your browser is told to block camera and microphone on this site.",
        "We do not sell your data, show ads or use advertising trackers.",
        "We do not use your orders to personalise anything." ] },
      { heading: "Memory", paragraphs: [
        "If you agree, FitLoom remembers things that make it more useful: your fit preferences, what you tell the shopping assistant, and how past purchases fitted. They are stored in a private memory space that belongs only to you, with our memory provider Geniffy.",
        "Your measurements and orders are never sent to memory. You can see everything remembered, where it came from, correct it, remove one thing, export it, or forget it all, on the Memory and privacy page. Every change is listed in an activity log." ] },
      { heading: "The shopping assistant", paragraphs: ["To answer you, the assistant sends your message, the recent chat, any memories recalled for you and a short summary of the catalogue to Google's Gemini service. The size suggestions in that summary are worked out on our server. Your typed measurements, orders and address are not sent."] },
      { heading: "Cookies", paragraphs: ["One cookie keeps you signed in for up to 7 days. It is only sent over HTTPS, cannot be read by page scripts, and is used for nothing else. There are no tracking or advertising cookies."] },
      { heading: "Erasing your data", paragraphs: ["Erase my data removes your memory, Fit Passport, feedback, wishlist, bag, reviews and activity. Orders are kept for accounting and are never used for personalisation."] },
      { heading: "Who else sees data", bullets: ["Razorpay, to take payment.", "Geniffy, to hold your memory, only if you agreed.", "Google, to run the shopping assistant."] },
    ],
  },
  terms: {
    slug: "terms", title: "Terms of use", summary: "The plain rules for using FitLoom.",
    sections: [
      { heading: "Using FitLoom", bullets: ["You must give accurate details and keep your password private.", "Do not misuse the site, probe it for weaknesses, or use it to harm others."] },
      { heading: "Orders and payment", bullets: [
        "Prices are in Indian rupees and include tax.",
        "An order is confirmed when your payment is verified. Stock is held for 15 minutes while you pay.",
        "We confirm every payment against the order amount. If the amount or currency does not match, we do not accept it." ] },
      { heading: "Discount codes", bullets: ["A code gives the discount shown in your bag, checked again on our server when you pay.", "Codes have limits and end dates, have no cash value and can be withdrawn. One code applies to one order."] },
      { heading: "Size suggestions", paragraphs: ["A suggestion is guidance worked out from what you gave us. It shows its evidence and what is missing. It is not a guarantee of fit."] },
      { heading: "Reviews", paragraphs: ["Only people with a delivered order can review it. Flagged text waits for a person to read it before it appears, and reported reviews can be withdrawn."] },
      { heading: "Liability", paragraphs: ["FitLoom is provided as a prototype, as it is. To the extent the law allows, we are not liable for indirect loss from using it."] },
    ],
  },
  about: {
    slug: "about", title: "About FitLoom", summary: "Fashion that learns from what actually fits.",
    sections: [
      { heading: "The idea", paragraphs: ["Buying clothes online means guessing a size from a chart. FitLoom remembers what has fitted you before, with your permission, and uses it to suggest a size you can check."] },
      { heading: "How a size is suggested", paragraphs: ["Measurements you typed count most, then how past purchases fitted, then your stated preference. Every suggestion shows which of those it used, how sure it is and what would make it better. If there is not enough to go on, it says so instead of guessing."] },
      { heading: "What we promise", bullets: ["No fake reviews, ratings or shipping updates.", "No body scanning.", "Everything remembered is visible, correctable and erasable."] },
      { heading: "Built for", paragraphs: ["FitLoom was built for the Studio1 Buildathon 2026, with Geniffy as its memory layer."] },
    ],
  },
};

export const FOOTER_POLICY_PATHS = ["/shipping-policy", "/return-policy", "/privacy-policy", "/terms", "/about", "/contact"] as const;
