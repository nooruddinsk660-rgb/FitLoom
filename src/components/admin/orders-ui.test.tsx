import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { allowedActions } from "@/domain/admin/orders";
import { OrderActions } from "./OrderActions";
import { RoleControl } from "./RoleControl";

const act = (status: string, fulfilment: string, hasPayment = true) => html(<OrderActions orderId="o1" allowed={allowedActions({ status, fulfilment, hasPayment })} />);

describe("OrderActions", () => {
  it("offers shipping details for a paid order being prepared, and cancel behind a confirmation", () => {
    const out = act("PAID", "PROCESSING");
    expect(out).toContain("Mark as shipped"); expect(out).toContain('name="trackingNumber"'); expect(out).toContain("Cancel and refund"); expect(out).toContain("I understand this puts the items back in stock");
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Cancel order and refund/); expect(out).not.toContain("Mark as delivered");
  });
  it("offers delivery only once shipped, with the reason why it matters", () => {
    const out = act("PAID", "SHIPPED"); expect(out).toContain("Mark as delivered"); expect(out).toContain("unlock fit feedback"); expect(out).not.toContain("Mark as shipped"); expect(out).not.toContain("Cancel and refund");
  });
  it("offers refund actions for an order that needs one, and only retries when a payment exists", () => {
    expect(act("REFUND_REQUIRED", "CANCELLED")).toContain("Send refund through Razorpay"); expect(act("REFUND_REQUIRED", "CANCELLED", false)).not.toContain("Send refund through Razorpay"); expect(act("REFUND_REQUIRED", "CANCELLED", false)).toContain("I refunded this manually");
  });
  it("says so when nothing can be done", () => expect(act("REFUNDED", "CANCELLED")).toContain("Nothing can be done"));
});

describe("OrderTimeline", () => {
  const events = [{ id: "1", note: "Shipped with Delhivery, tracking DL1.", at: "2026-12-13T10:00:00Z", visible: true }, { id: "2", note: "Cancel reason: test", at: "2026-12-13T11:00:00Z", visible: false }];
  it("shows internal notes only to admins, marked as internal", () => {
    expect(html(<OrderTimeline events={events} showInternal />)).toContain("Internal");
    expect(html(<OrderTimeline events={events.slice(0, 1)} />)).not.toContain("Internal");
  });
  it("renders nothing without events", () => expect(html(<OrderTimeline events={[]} />)).toBe(""));
});

describe("RoleControl", () => {
  it("offers the opposite role, and nothing for yourself", () => {
    expect(html(<RoleControl userId="u" role="CUSTOMER" isSelf={false} />)).toContain("Make admin");
    expect(html(<RoleControl userId="u" role="ADMIN" isSelf={false} />)).toContain("Remove admin access");
    const self = html(<RoleControl userId="u" role="ADMIN" isSelf />); expect(self).toContain("cannot change your own role"); expect(self).not.toContain("Remove admin access");
  });
});
