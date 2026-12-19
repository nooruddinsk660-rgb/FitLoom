import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";
import { signSession, verifySession } from "./token";
import { safeNext } from "../lib/safe-next";

beforeAll(() => { process.env.AUTH_SECRET = "x".repeat(40); });

describe("passwords", () => {
  it("verifies the right password only", async () => {
    const h = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
  it("salts every hash", async () => expect(await hashPassword("same")).not.toBe(await hashPassword("same")));
});

describe("sessions", () => {
  const claims = { sub: "u1", role: "CUSTOMER" as const, email: "a@b.in", name: "Asha" };
  it("round-trips", async () => expect(await verifySession(await signSession(claims))).toEqual(claims));
  it("rejects tampering and junk", async () => {
    const t = await signSession(claims);
    expect(await verifySession(t.slice(0, -2) + "xx")).toBeNull();
    expect(await verifySession("abc")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
  it("rejects a token signed with another secret", async () => {
    const t = await signSession(claims);
    process.env.AUTH_SECRET = "y".repeat(40);
    expect(await verifySession(t)).toBeNull();
    process.env.AUTH_SECRET = "x".repeat(40);
  });
});

describe("safeNext", () => {
  it("blocks open redirects", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil")).toBe("/");
    expect(safeNext("/orders")).toBe("/orders");
    expect(safeNext(undefined)).toBe("/");
  });
});
