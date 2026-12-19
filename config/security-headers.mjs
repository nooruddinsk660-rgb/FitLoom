/**
 * Security headers for every response. Pure so it can be unit tested.
 * Third parties allowed: Razorpay Checkout only (script, frame, API). Nothing else loads from outside.
 * Camera and microphone are denied by policy: FitLoom never scans a body or a face.
 * Known limit: Next 14 hydration needs inline scripts, so script-src keeps 'unsafe-inline'. A per-request nonce is the next hardening step.
 * 3D phase: self-hosted wasm decoders will need 'wasm-unsafe-eval'; blob: workers are already allowed.
 */
export function securityHeaders({ dev = false } = {}) {
  const razorpay = "https://*.razorpay.com";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${razorpay}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${razorpay}${dev ? " ws: wss:" : ""}`,
    `frame-src ${razorpay}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${razorpay}`,
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
  if (!dev) headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  return headers;
}
