export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "EXPIRED" | "CANCELLED" | "REFUND_REQUIRED" | "REFUNDED";

/** What the shopper is told. Never promises shipping, tracking or delivery dates that do not exist. */
export function statusCopy(s: string): { title: string; body: string } {
  switch (s) {
    case "PAID": return { title: "Thank you. Your order is confirmed.", body: "We have received your payment. We will update this page as your order progresses." };
    case "PENDING_PAYMENT": return { title: "Waiting for payment confirmation.", body: "If you have paid, this can take a minute to arrive. Reload this page shortly. You do not need to pay again." };
    case "EXPIRED": case "CANCELLED": return { title: "This order was not completed.", body: "No payment was taken for it and the items were released. Your bag is unchanged." };
    case "REFUND_REQUIRED": return { title: "We need to refund your payment.", body: "Payment arrived after the items were released and they are no longer in stock. A refund to your original payment method is being processed." };
    case "REFUNDED": return { title: "Your payment was refunded.", body: "The refund was sent to your original payment method. Your bank decides how long it takes to show." };
    default: return { title: "Order status unavailable.", body: "Please contact support with your order number." };
  }
}

export const statusLabel = (s: string) => ({ PAID: "Paid", PENDING_PAYMENT: "Awaiting payment", EXPIRED: "Not completed", CANCELLED: "Cancelled",
  REFUND_REQUIRED: "Refund in progress", REFUNDED: "Refunded" } as Record<string, string>)[s] ?? s;

/** The shopper-facing headline. A paid order is described by where it is in fulfilment. */
export function orderHeadline(status: string, fulfilment: string) {
  if (status !== "PAID") return statusLabel(status);
  return ({ PROCESSING: "Paid, being prepared", SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled" } as Record<string, string>)[fulfilment] ?? "Paid";
}
/** No delivery dates or promises: only what has actually happened. */
export function fulfilmentCopy(fulfilment: string) {
  return ({ PROCESSING: "We are preparing your order. Tracking details appear here once it ships.", SHIPPED: "Your order is on its way. Use the tracking details below.",
    DELIVERED: "Your order was marked delivered. You can now tell us how it fit and write a review.", CANCELLED: "This order was cancelled and your payment is being refunded." } as Record<string, string>)[fulfilment] ?? "";
}
