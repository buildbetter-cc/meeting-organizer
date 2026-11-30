import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** A random, URL-safe secret (192 bits). */
export function generateToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Compares two secrets in constant time. */
export function tokensMatch(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** SHA-256 of a secret, as hex. Sign-in and session tokens are stored only in this form. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
