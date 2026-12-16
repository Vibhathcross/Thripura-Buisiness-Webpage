import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { WorkOrderModel } from "@/lib/db/models";
import { createWorkOrderSchema, updateWorkOrderStatusSchema } from "@/lib/work-orders/schemas";

const { mockRequireApiAuth, mockRequireApiAdmin } = vi.hoisted(() => ({
  mockRequireApiAuth: vi.fn(),
  mockRequireApiAdmin: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiAuth: () => mockRequireApiAuth(),
  requireApiAdmin: () => mockRequireApiAdmin(),
}));

vi.mock("@/lib/db/mongoose", () => ({
  connectDB: vi.fn().mockResolvedValue(undefined),
}));

import { GET as getUserOrders } from "@/app/api/work-orders/route";
import { GET as getAdminOrders } from "@/app/api/admin/work-orders/route";
import { PATCH as patchAdminOrder } from "@/app/api/admin/work-orders/[id]/route";

describe("Service Bookings, Voice Notes, Work History & Payment Tracking", () => {
  beforeEach(() => {
    mockRequireApiAuth.mockReset();
    mockRequireApiAdmin.mockReset();
  });

  it("registers strict WorkOrderModel collection", () => {
    expect(WorkOrderModel.collection.collectionName).toBe("work_orders");
    expect(WorkOrderModel.schema.get("strict")).toBe(true);
    expect(WorkOrderModel.schema.path("mobileNumber").isRequired).toBe(true);
    expect(WorkOrderModel.schema.path("workNote").isRequired).toBe(true);
    expect(WorkOrderModel.schema.path("paymentStatus").options.default).toBe("unpaid");
  });

  it("enforces required mobileNumber & workNote while keeping copies, dueDate, and audio optional", () => {
    expect(
      createWorkOrderSchema.safeParse({
        serviceId: null,
        customServiceTitle: "School Diary & Flex Banner",
        mobileNumber: "+91 9876543210",
        workNote: "എനിക്ക് 200 സ്കൂൾ ഡയറികൾ കസ്റ്റം പ്രിന്റിംഗ് ചെയ്യണം.",
      }).success,
    ).toBe(true);

    expect(
      createWorkOrderSchema.safeParse({
        serviceId: "507f1f77bcf86cd799439011",
        mobileNumber: "123",
        workNote: "Print 500 brochures in Malayalam.",
      }).success,
    ).toBe(false);

    expect(
      createWorkOrderSchema.safeParse({
        serviceId: "507f1f77bcf86cd799439011",
        mobileNumber: "+91 9876543210",
        workNote: "hi",
      }).success,
    ).toBe(false);

    expect(
      createWorkOrderSchema.safeParse({
        serviceId: "507f1f77bcf86cd799439011",
        mobileNumber: "+91 9876543210",
        workNote: "1000 മൾട്ടികളർ ബ്രോഷറുകൾ പ്രിന്റ് ചെയ്യണം.",
        dueDate: "+275760-05-05",
      }).success,
    ).toBe(false);

    expect(
      createWorkOrderSchema.safeParse({
        serviceId: "507f1f77bcf86cd799439011",
        mobileNumber: "+91 9876543210",
        workNote: "1000 മൾട്ടികളർ ബ്രോഷറുകൾ പ്രിന്റ് ചെയ്യണം.",
        copies: null,
        dueDate: null,
        attachments: [
          {
            url: "https://res.cloudinary.com/demo/video/upload/v1/voice.webm",
            cloudinaryPublicId: "thripura-offsets/chat/voice1",
            mimeType: "audio/webm",
            originalName: "voice-note.webm",
            sizeBytes: 24576,
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("validates admin confirmation, optional bilingual/voice reply, and payment status", () => {
    expect(
      updateWorkOrderStatusSchema.safeParse({
        status: "confirmed",
        paymentStatus: "partial",
        quotedAmount: 2500,
        paymentNote: "₹1,000 advance paid via UPI",
        adminNote: "ഓർഡർ സ്ഥിരീകരിച്ചു. പ്രിന്റിംഗ് നാളെ ആരംഭിക്കും.",
        adminAttachments: [
          {
            url: "https://res.cloudinary.com/demo/video/upload/v1/admin-voice.webm",
            cloudinaryPublicId: "thripura-offsets/chat/admin_voice",
            mimeType: "audio/webm",
            originalName: "admin-reply.webm",
            sizeBytes: 18200,
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      updateWorkOrderStatusSchema.safeParse({
        status: "confirmed",
      }).success,
    ).toBe(true);
  });

  it("blocks unauthenticated customer bookings and non-admin work-order management", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    });
    const userRes = await getUserOrders();
    expect(userRes.status).toBe(401);

    mockRequireApiAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const adminListRes = await getAdminOrders(
      new Request("http://localhost:3010/api/admin/work-orders"),
    );
    expect(adminListRes.status).toBe(403);

    const adminPatchRes = await patchAdminOrder(
      new Request("http://localhost:3010/api/admin/work-orders/507f1f77bcf86cd799439011", {
        method: "PATCH",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: "507f1f77bcf86cd799439011" }) },
    );
    expect(adminPatchRes.status).toBe(403);
  });
});
