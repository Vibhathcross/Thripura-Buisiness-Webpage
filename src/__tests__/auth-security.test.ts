import { beforeEach, describe, expect, it } from "vitest";
import {
  evaluatePasswordStrength,
  hashPassword,
  isCommonPassword,
  verifyDummyPassword,
  verifyPassword,
} from "@/lib/auth/password";
import { registerSchema } from "@/lib/auth/schemas";
import { constantTimeEqual, generateOpaqueToken, hashToken } from "@/lib/auth/tokens";
import {
  clearDevEmailOutbox,
  getDevEmailOutbox,
  sendSignInNotificationEmail,
} from "@/lib/email/mailer";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkLoginRateLimit, resetInMemoryRateLimits } from "@/lib/security/rate-limit";
import {
  hasDisallowedKeys,
  parseSafeJsonBody,
  sanitizeRedirectPath,
} from "@/lib/security/sanitize";
import { z } from "zod";

describe("Phase 2 Authentication & Security Controls", () => {
  beforeEach(() => {
    resetInMemoryRateLimits();
  });

  it("hashes and verifies passwords with Argon2id", async () => {
    const pw = "Thripura#Print2026!";
    const hashed = await hashPassword(pw);
    expect(hashed.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hashed, pw)).toBe(true);
    expect(await verifyPassword(hashed, "WrongPassword123!")).toBe(false);
    await expect(verifyDummyPassword("WrongPassword123!")).resolves.toBeUndefined();
  });

  it("blocks common passwords and evaluates password strength", () => {
    expect(isCommonPassword("Password123")).toBe(true);
    expect(isCommonPassword("thripura123")).toBe(true);
    expect(evaluatePasswordStrength("Password123").isAcceptable).toBe(false);
    expect(evaluatePasswordStrength("Strong!Press#2026").isAcceptable).toBe(true);
  });

  it("supports Unicode/Malayalam names and rejects role escalation fields", () => {
    const valid = registerSchema.safeParse({
      name: "രാഹുൽ നായർ",
      email: "rahul@example.com",
      password: "Strong!Press#2026",
      confirmPassword: "Strong!Press#2026",
      preferredLanguage: "ml",
    });
    expect(valid.success).toBe(true);

    const escalation = registerSchema.safeParse({
      name: "Attacker",
      email: "attacker@example.com",
      password: "Strong!Press#2026",
      confirmPassword: "Strong!Press#2026",
      role: "admin",
    });
    expect(escalation.success).toBe(false);
  });

  it("generates opaque tokens and compares SHA-256 hashes in constant time", () => {
    const token = generateOpaqueToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    const digest = hashToken(token);
    expect(digest).toHaveLength(64);
    expect(constantTimeEqual(digest, hashToken(token))).toBe(true);
    expect(constantTimeEqual(digest, hashToken("different-token"))).toBe(false);
  });

  it("rejects NoSQL operator keys and oversized JSON bodies", async () => {
    expect(hasDisallowedKeys({ email: { $ne: "" } })).toBe(true);
    expect(hasDisallowedKeys({ "user.role": "admin" })).toBe(true);
    expect(hasDisallowedKeys({ email: "user@example.com" })).toBe(false);

    const schema = z.object({ email: z.string() }).strict();
    const nosqlReq = new Request("http://localhost:3010/api/test", {
      method: "POST",
      body: JSON.stringify({ email: { $gt: "" } }),
    });
    const nosqlRes = await parseSafeJsonBody(nosqlReq, schema);
    expect(nosqlRes.ok).toBe(false);

    const hugeReq = new Request("http://localhost:3010/api/test", {
      method: "POST",
      body: JSON.stringify({ email: "a".repeat(120 * 1024) }),
    });
    const hugeRes = await parseSafeJsonBody(hugeReq, schema);
    expect(hugeRes.ok).toBe(false);
    if (!hugeRes.ok) {
      expect(hugeRes.status).toBe(413);
    }
  });

  it("blocks open redirects and cross-origin mutations", () => {
    expect(sanitizeRedirectPath("/en/dashboard")).toBe("/en/dashboard");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/dashboard");

    const sameOriginReq = new Request("http://localhost:3010/api/auth/register", {
      method: "POST",
      headers: { host: "localhost:3010", origin: "http://localhost:3010" },
    });
    expect(verifySameOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request("http://localhost:3010/api/auth/register", {
      method: "POST",
      headers: { host: "localhost:3010", origin: "https://attacker.example" },
    });
    expect(verifySameOrigin(crossOriginReq)).toBe(false);
  });

  it("enforces login rate limiting after 5 attempts", async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await checkLoginRateLimit("10.0.0.1", "user@example.com");
      expect(res.allowed).toBe(true);
    }
    const blocked = await checkLoginRateLimit("10.0.0.1", "user@example.com");
    expect(blocked.allowed).toBe(false);
  });

  it("sends bilingual sign-in notification email on login", async () => {
    const prevMongo = process.env.MONGODB_URI;
    const prevAuth = process.env.AUTH_SECRET;
    process.env.MONGODB_URI = "mongodb://localhost:27017/thripura_test";
    process.env.AUTH_SECRET = "a_very_secure_test_secret_at_least_32_chars";
    try {
      clearDevEmailOutbox();
      await sendSignInNotificationEmail({
        to: "customer@example.com",
        name: "രാഹുൽ",
        language: "ml",
        provider: "google",
        dashboardUrl: "http://localhost:3010/ml/dashboard",
        resetUrl: "http://localhost:3010/ml/forgot-password",
      });
      const outbox = getDevEmailOutbox();
      expect(outbox).toHaveLength(1);
      expect(outbox[0]?.kind).toBe("sign-in");
      expect(outbox[0]?.language).toBe("ml");
      expect(outbox[0]?.to).toBe("customer@example.com");
    } finally {
      process.env.MONGODB_URI = prevMongo;
      process.env.AUTH_SECRET = prevAuth;
    }
  });
});
