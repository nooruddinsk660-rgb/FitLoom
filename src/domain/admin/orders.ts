import { z } from "zod";

export const FULFILMENT = ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export type Fulfilment = (typeof FULFILMENT)[number];
export const FULFILMENT_LABEL: Record<string, string> = { PROCESSING: "Being prepared", SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled" };
export const ORDER_FILTERS = ["all", "PAID", "PENDING_PAYMENT", "REFUND_REQUIRED", "REFUNDED", "CLOSED"] as const; // CLOSED: expired or cancelled before payment
export const ORDER_FILTER_LABEL: Record<(typeof ORDER_FILTERS)[number], string> = { all: "All", PAID: "Paid", PENDING_PAYMENT: "Awaiting payment", REFUND_REQUIRED: "Refund needed", REFUNDED: "Refunded", CLOSED: "Not completed" };

export const OrderListQuery = z.object({ status: z.enum(ORDER_FILTERS).default("all"), fulfilment: z.enum(["all", ...FULFILMENT]).default("all"), q: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).max(500).default(1) });
export const CustomerListQuery = z.object({ sort: z.enum(["recent", "spend"]).default("recent"), q: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).max(500).default(1) });

const blank = (v: unknown) => (v === "" || v === undefined ? null : v);
export const ShipInput = z.object({
  carrier: z.string().trim().min(2, "Enter the courier.").max(40),
  trackingNumber: z.string().trim().min(3, "Enter the tracking number.").max(40).regex(/^[A-Za-z0-9-]+$/, "Tracking numbers use letters, numbers and dashes."),
  trackingUrl: z.preprocess(blank, z.string().trim().max(300).url("Enter a valid link.").refine((u) => u.startsWith("https://"), "Tracking links must start with https://").nullable()),
});
export const AdminOrderAction = z.discriminatedUnion("action", [
  ShipInput.extend({ action: z.literal("ship") }), z.object({ action: z.literal("deliver") }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().min(3, "Give a reason, for the record.").max(200) }),
  z.object({ action: z.literal("retry_refund") }), z.object({ action: z.literal("mark_refunded") }),
]);
export type AdminOrderAction = z.infer<typeof AdminOrderAction>;

/** What an admin may do to an order right now. The server re-checks atomically; this only decides which buttons to show. */
export function allowedActions(o: { status: string; fulfilment: string; hasPayment: boolean }) {
  const paid = o.status === "PAID";
  return { ship: paid && o.fulfilment === "PROCESSING", deliver: paid && o.fulfilment === "SHIPPED", cancel: paid && o.fulfilment === "PROCESSING",
    retryRefund: o.status === "REFUND_REQUIRED" && o.hasPayment, markRefunded: o.status === "REFUND_REQUIRED" };
}

export const RoleInput = z.object({ role: z.enum(["CUSTOMER", "ADMIN"]) });
export function canChangeRole(i: { actorId: string; targetId: string; from: string; to: string; adminCount: number }): { ok: true } | { ok: false; status: number; message: string } {
  if (i.from === i.to) return { ok: false, status: 409, message: `They are already ${i.to === "ADMIN" ? "an admin" : "a customer"}.` };
  if (i.actorId === i.targetId) return { ok: false, status: 400, message: "You cannot change your own role. Ask another admin." };
  if (i.from === "ADMIN" && i.adminCount <= 1) return { ok: false, status: 409, message: "There must always be at least one admin." };
  return { ok: true };
}
