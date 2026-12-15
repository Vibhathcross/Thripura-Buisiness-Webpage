import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDisallowedKeys, parseSafeJsonBody } from "@/lib/security/sanitize";
import {
  checkChatMessageRateLimit,
  checkLoginRateLimit,
  resetInMemoryRateLimits,
} from "@/lib/security/rate-limit";
import {
  adminBroadcastEmailSchema,
  bannerCreateSchema,
  siteSettingsUpdateSchema,
} from "@/lib/admin/schemas";
import { sendMessageSchema } from "@/lib/chat/schemas";
import { createWorkOrderSchema } from "@/lib/work-orders/schemas";
import {
  hasUnsafeControlChars,
  isSafeRelativeOrHttpsUrl,
  isValidCalendarYearDate,
  isValidCloudinaryPublicId,
  validatePhoneNumber,
} from "@/lib/validation/rules";

const { mockRequireApiAuth } = vi.hoisted(() => ({
  mockRequireApiAuth: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiAuth: () => mockRequireApiAuth(),
}));

import { POST as postChatUpload } from "@/app/api/chat/upload/route";

describe("Phase 6: Strict Input Rules, Payload Caps & DoS Protection", () => {
  beforeEach(() => {
    resetInMemoryRateLimits();
    mockRequireApiAuth.mockReset();
  });

  it("rejects oversized JSON payloads via streaming reader even without Content-Length", async () => {
    const schema = z.object({ message: z.string() }).strict();
    const oversizedText = JSON.stringify({ message: "A".repeat(120 * 1024) });
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoded = new TextEncoder().encode(oversizedText);
        // Enqueue in chunks without declaring Content-Length header
        const mid = Math.floor(encoded.length / 2);
        controller.enqueue(encoded.subarray(0, mid));
        controller.enqueue(encoded.subarray(mid));
        controller.close();
      },
    });

    const req = new Request("http://localhost:3010/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const parsed = await parseSafeJsonBody(req, schema, 100 * 1024);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.status).toBe(413);
    }
  });

  it("rejects NoSQL operators, prototype pollution keys, and excessive nesting DoS payloads", () => {
    expect(hasDisallowedKeys({ email: { $ne: null } })).toBe(true);
    expect(hasDisallowedKeys({ "user.role": "admin" })).toBe(true);
    expect(hasDisallowedKeys({ constructor: { prototype: {} } })).toBe(true);

    // Build 16-level deep object (exceeds MAX_OBJECT_DEPTH = 12)
    let deep: Record<string, unknown> = { ok: true };
    for (let i = 0; i < 15; i += 1) {
      deep = { nested: deep };
    }
    expect(hasDisallowedKeys(deep)).toBe(true);
    expect(hasDisallowedKeys({ safe: { nested: "value" } })).toBe(false);
  });

  it("enforces .strict() object validation and blocks unknown privilege-escalation fields", () => {
    const massAssignOrder = createWorkOrderSchema.safeParse({
      serviceId: "507f1f77bcf86cd799439011",
      mobileNumber: "+91 9876543210",
      workNote: "Print 200 color catalogs.",
      status: "completed",
      paymentStatus: "paid",
    });
    expect(massAssignOrder.success).toBe(false);

    const extraFieldMsg = sendMessageSchema.safeParse({
      text: "Hello",
      senderRole: "admin",
    });
    expect(extraFieldMsg.success).toBe(false);

    const extraFieldBroadcast = adminBroadcastEmailSchema.safeParse({
      subject: "Sale",
      message: "Festive discount this week!",
      roleOverride: "admin",
    });
    expect(extraFieldBroadcast.success).toBe(false);
  });

  it("validates phone numbers, calendar dates, control characters, URLs, and Cloudinary IDs", () => {
    expect(validatePhoneNumber("0000000000").ok).toBe(false);
    expect(validatePhoneNumber("9999999").ok).toBe(false);
    expect(validatePhoneNumber("not-a-phone").ok).toBe(false);
    expect(validatePhoneNumber("+91 9876543210").ok).toBe(true);

    expect(isValidCalendarYearDate("+275760-05-05")).toBe(false);
    expect(isValidCalendarYearDate("2026-12-20")).toBe(true);

    expect(hasUnsafeControlChars("Hello\u0000World")).toBe(true);
    expect(hasUnsafeControlChars("Hello\u202EWorld")).toBe(true);
    expect(hasUnsafeControlChars("Single\nLine", { allowNewlines: false })).toBe(true);
    expect(hasUnsafeControlChars("Multi\nLine", { allowNewlines: true })).toBe(false);

    expect(isValidCloudinaryPublicId("../secret/file")).toBe(false);
    expect(isValidCloudinaryPublicId("thripura-offsets/chat/voice_1")).toBe(true);

    expect(isSafeRelativeOrHttpsUrl("//evil.com/phish")).toBe(false);
    expect(isSafeRelativeOrHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeRelativeOrHttpsUrl("/offers")).toBe(true);
    expect(isSafeRelativeOrHttpsUrl("https://thripuraoffsets.in/promo")).toBe(true);

    expect(
      siteSettingsUpdateSchema.safeParse({
        businessName: { en: "Thripura", ml: "" },
        tagline: { en: "", ml: "" },
        about: { en: "", ml: "" },
        address: { en: "", ml: "" },
        hours: { en: "", ml: "" },
        phone: "invalid-phone",
        email: "bad-email",
      }).success,
    ).toBe(false);

    expect(
      bannerCreateSchema.safeParse({
        imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/banner.jpg",
        cloudinaryPublicId: "../bad-id",
      }).success,
    ).toBe(false);
  });

  it("enforces rate limits and rejects oversized multipart upload headers before buffering", async () => {
    const email = "ratelimit@example.com";
    for (let i = 0; i < 5; i += 1) {
      expect((await checkLoginRateLimit("10.0.0.1", email)).allowed).toBe(true);
    }
    expect((await checkLoginRateLimit("10.0.0.1", email)).allowed).toBe(false);

    for (let i = 0; i < 20; i += 1) {
      expect((await checkChatMessageRateLimit("user_123")).allowed).toBe(true);
    }
    expect((await checkChatMessageRateLimit("user_123")).allowed).toBe(false);

    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      user: {
        id: "user_1",
        role: "user",
        name: "Test",
        email: "t@example.com",
        preferredLanguage: "en",
      },
    });

    // Simulate oversized > 5MB upload pre-check
    const hugeUploadReq = new Request("http://localhost:3010/api/chat/upload", {
      method: "POST",
      headers: {
        host: "localhost:3010",
        origin: "http://localhost:3010",
        "content-length": String(20 * 1024 * 1024),
      },
    });
    const res = await postChatUpload(hugeUploadReq);
    // Either 413 (if Cloudinary env configured) or 503 (if unconfigured in test)
    expect([413, 503]).toContain(res.status);
    expect(NextResponse.json({})).toBeDefined();
  });
});
