import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await scrypt(pw, salt, 64)).toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [tag, s, k] = stored.split("$");
  if (tag !== "scrypt" || !s || !k) return false;
  const expected = Buffer.from(k, "base64");
  const actual = await scrypt(pw, Buffer.from(s, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

let dummy: Promise<string> | undefined;
/** Burn equal time when the email is unknown so login timing does not reveal accounts. */
export async function burnPasswordCheck(pw: string) { await verifyPassword(pw, await (dummy ??= hashPassword("x-not-a-real-password"))); }
