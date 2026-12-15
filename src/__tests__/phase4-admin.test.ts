import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { detectImageMime, signCloudinaryParams } from "@/lib/media/cloudinary";
import {
  adminBroadcastEmailSchema,
  bannerReorderSchema,
  isValidObjectId,
  offerCreateSchema,
  siteSettingsUpdateSchema,
} from "@/lib/admin/schemas";

const { mockRequireApiAdmin } = vi.hoisted(() => ({
  mockRequireApiAdmin: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiAdmin: () => mockRequireApiAdmin(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

import { GET as getUsers } from "@/app/api/admin/users/route";
import { PUT as putSettings } from "@/app/api/admin/settings/route";
import { POST as postUpload } from "@/app/api/admin/upload/route";
import { POST as postBroadcastEmail } from "@/app/api/admin/broadcast-email/route";

describe("Phase 4: Media Security, Validation & Admin RBAC", () => {
  beforeEach(() => {
    mockRequireApiAdmin.mockReset();
  });

  it("validates image magic bytes and rejects spoofed binaries or SVGs", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const spoofedSvg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const peExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0, 0, 0, 0, 0, 0]);

    expect(detectImageMime(jpeg)).toBe("image/jpeg");
    expect(detectImageMime(png)).toBe("image/png");
    expect(detectImageMime(webp)).toBe("image/webp");
    expect(detectImageMime(spoofedSvg)).toBeNull();
    expect(detectImageMime(peExe)).toBeNull();
  });

  it("produces deterministic Cloudinary SHA-1 signatures with sorted parameters", () => {
    const secret = "test_secret_123";
    const sig = signCloudinaryParams(
      { timestamp: 1700000000, folder: "thripura-offsets/banners" },
      secret,
    );
    const expected = crypto
      .createHash("sha1")
      .update(`folder=thripura-offsets/banners&timestamp=1700000000${secret}`)
      .digest("hex");

    expect(sig).toBe(expected);
  });

  it("validates admin schemas (dates, https URLs, ObjectIds)", () => {
    expect(isValidObjectId("507f1f77bcf86cd799439011")).toBe(true);
    expect(isValidObjectId("not-an-id")).toBe(false);

    const invalidDateOffer = offerCreateSchema.safeParse({
      title: { en: "Onam Discount", ml: "ഓണം ഓഫർ" },
      description: { en: "", ml: "" },
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/offer.jpg",
      cloudinaryPublicId: "thripura-offsets/offers/offer",
      startDate: "2026-10-15",
      endDate: "2026-10-01",
    });
    expect(invalidDateOffer.success).toBe(false);

    const badSettings = siteSettingsUpdateSchema.safeParse({
      businessName: { en: "Thripura Offsets", ml: "" },
      tagline: { en: "", ml: "" },
      about: { en: "", ml: "" },
      address: { en: "", ml: "" },
      hours: { en: "", ml: "" },
      socialLinks: {
        facebook: "javascript:alert(1)",
        instagram: "",
        whatsapp: "+91 9876543210",
        youtube: "",
      },
    });
    expect(badSettings.success).toBe(false);

    expect(bannerReorderSchema.safeParse({ orderedIds: ["bad-id"] }).success).toBe(false);
    expect(
      bannerReorderSchema.safeParse({ orderedIds: ["507f1f77bcf86cd799439011"] }).success,
    ).toBe(true);
  });

  it("enforces admin 401/403 RBAC inside admin API routes", async () => {
    mockRequireApiAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const userRes = await getUsers(new Request("http://localhost:3010/api/admin/users"));
    expect(userRes.status).toBe(403);

    const settingsRes = await putSettings(
      new Request("http://localhost:3010/api/admin/settings", {
        method: "PUT",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }),
    );
    expect(settingsRes.status).toBe(403);

    const uploadRes = await postUpload(
      new Request("http://localhost:3010/api/admin/upload", {
        method: "POST",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
        },
      }),
    );
    expect(uploadRes.status).toBe(403);

    const broadcastRes = await postBroadcastEmail(
      new Request("http://localhost:3010/api/admin/broadcast-email", {
        method: "POST",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ subject: "Offer", message: "15% off today!" }),
      }),
    );
    expect(broadcastRes.status).toBe(403);
  }, 15_000);

  it("validates admin email broadcast schema and blocks dangerous CTA URLs", () => {
    expect(
      adminBroadcastEmailSchema.safeParse({
        subject: "ഓണം സ്പെഷ്യൽ പ്രിന്റിംഗ് ഓഫർ",
        message: "എല്ലാ ബ്രോഷറുകൾക്കും 15% കിഴിവ്!",
        audience: "verified",
        ctaLabel: "View Offer",
        ctaUrl: "/offers",
      }).success,
    ).toBe(true);

    expect(
      adminBroadcastEmailSchema.safeParse({
        subject: "Promo",
        message: "Click here",
        ctaUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
});
