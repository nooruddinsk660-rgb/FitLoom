import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers.mjs";

type H = { key: string; value: string };
const get = (hs: H[], k: string) => hs.find((h) => h.key === k)?.value;

describe("securityHeaders", () => {
  const prod: H[] = securityHeaders({ dev: false });
  const dev: H[] = securityHeaders({ dev: true });
  const csp = get(prod, "Content-Security-Policy")!;

  it("locks the dangerous defaults down", () => {
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(get(prod, "X-Content-Type-Options")).toBe("nosniff");
    expect(get(prod, "X-Frame-Options")).toBe("DENY");
  });
  it("allows Razorpay Checkout and nothing else third-party for scripts and frames", () => {
    const script = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    const frame = csp.split("; ").find((d) => d.startsWith("frame-src"))!;
    expect(script).toContain("https://*.razorpay.com");
    expect(frame).toBe("frame-src https://*.razorpay.com");
    expect(script.split(" ").filter((t) => t.startsWith("http"))).toEqual(["https://*.razorpay.com"]);
  });
  it("never ships unsafe-eval or a bare wildcard in production", () => {
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toMatch(/script-src[^;]*\s\*(\s|;|$)/);
    expect(csp).not.toContain("ws:");
  });
  it("only relaxes eval and websockets in development", () => {
    const d = get(dev, "Content-Security-Policy")!;
    expect(d).toContain("'unsafe-eval'");
    expect(d).toContain("ws:");
  });
  it("sends HSTS only in production", () => {
    expect(get(prod, "Strict-Transport-Security")).toContain("max-age=");
    expect(get(dev, "Strict-Transport-Security")).toBeUndefined();
  });
  it("denies camera and microphone by policy", () => {
    const p = get(prod, "Permissions-Policy")!;
    expect(p).toContain("camera=()");
    expect(p).toContain("microphone=()");
  });
  it("allows blob workers for the future 3D phase", () => expect(csp).toContain("worker-src 'self' blob:"));
});
