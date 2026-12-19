export class PaymentsNotConfigured extends Error { constructor() { super("Razorpay is not configured"); } }
export class PaymentsUpstreamError extends Error {}

export function razorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new PaymentsNotConfigured();
  return { keyId, keySecret, webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || undefined };
}

async function call(path: string, body: unknown) {
  const { keyId, keySecret } = razorpayConfig();
  let res: Response;
  try {
    res = await fetch(`https://api.razorpay.com/v1${path}`, { method: "POST", signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` }, body: JSON.stringify(body) });
  } catch { throw new PaymentsUpstreamError("Razorpay unreachable"); }
  if (!res.ok) throw new PaymentsUpstreamError(`Razorpay error ${res.status}`);
  return res.json();
}

export async function createRazorpayOrder(a: { amountPaise: number; receipt: string }): Promise<string> {
  const r = await call("/orders", { amount: a.amountPaise, currency: "INR", receipt: a.receipt, payment_capture: 1 });
  if (typeof r?.id !== "string") throw new PaymentsUpstreamError("Razorpay returned no order id");
  return r.id;
}
export async function refundRazorpayPayment(paymentId: string): Promise<void> { await call(`/payments/${encodeURIComponent(paymentId)}/refund`, { speed: "normal" }); }
