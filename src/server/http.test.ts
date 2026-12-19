import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiError, assertSameOrigin } from "./http";

const req = (headers: Record<string, string>) => new Request("http://localhost/api/x", { method: "POST", headers });
const body = async (r: Response) => r.json();

describe("apiError", () => {
  it("passes through a Response that was thrown on purpose", async () => {
    const r = new Response("x", { status: 418 });
    expect(apiError(r)).toBe(r);
  });
  it("turns a zod failure into a 400 that names the field", async () => {
    const e = z.object({ fullName: z.string() }).safeParse({}).error!;
    const r = apiError(e);
    expect(r.status).toBe(400);
    expect(await body(r)).toEqual({ error: "fullName is required.", field: "fullName" });
  });
  it("keeps a human zod message as written", async () => {
    const e = z.object({ pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode.") }).safeParse({ pincode: "1" }).error!;
    expect(await body(apiError(e))).toEqual({ error: "Enter a valid 6-digit pincode.", field: "pincode" });
  });
  it("lets Next.js control-flow errors through instead of turning them into a 500", () => {
    for (const digest of ["DYNAMIC_SERVER_USAGE", "NEXT_REDIRECT;replace;/login;307;", "NEXT_NOT_FOUND"])
      expect(() => apiError(Object.assign(new Error("x"), { digest }))).toThrow();
  });
  it("hides internals on unexpected errors", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = apiError(new Error("password=hunter2 connection string"));
    expect(r.status).toBe(500);
    expect(JSON.stringify(await body(r))).not.toContain("hunter2");
    spy.mockRestore();
  });
});

describe("assertSameOrigin", () => {
  it("accepts a matching origin and host", () => {
    expect(() => assertSameOrigin(req({ origin: "https://fitloom.app", host: "fitloom.app" }))).not.toThrow();
  });
  it("rejects a missing or foreign origin", () => {
    expect(() => assertSameOrigin(req({ host: "fitloom.app" }))).toThrow();
    expect(() => assertSameOrigin(req({ origin: "https://evil.example", host: "fitloom.app" }))).toThrow();
  });
});
