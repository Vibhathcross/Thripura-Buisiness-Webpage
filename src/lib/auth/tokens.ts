import crypto from "node:crypto";

/**
 * Generates a cryptographically strong URL-safe opaque token (256-bit).
 */
export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Hashes a token using SHA-256 hex digest before persisting in MongoDB.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/**
 * Constant-time comparison of two hex strings (or equal-length UTF-8 strings).
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
