import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { detectChatAttachmentMime } from "@/lib/media/cloudinary";
import { sendMessageSchema } from "@/lib/chat/schemas";
import { formatStructuredDueDate, parseStructuredChatMessage } from "@/lib/chat/structured-message";

const { mockRequireApiAuth, mockRequireApiAdmin, mockGetServerPusher, mockFindById } = vi.hoisted(
  () => ({
    mockRequireApiAuth: vi.fn(),
    mockRequireApiAdmin: vi.fn(),
    mockGetServerPusher: vi.fn(),
    mockFindById: vi.fn(),
  }),
);

vi.mock("@/lib/auth/guards", () => ({
  requireApiAuth: () => mockRequireApiAuth(),
  requireApiAdmin: () => mockRequireApiAdmin(),
}));

vi.mock("@/lib/chat/pusher", () => ({
  ADMIN_INBOX_CHANNEL: "private-admin-inbox",
  conversationChannelName: (id: string) => `private-conversation-${id}`,
  getServerPusher: () => mockGetServerPusher(),
  isPusherServerConfigured: () => false,
  triggerChatEvent: vi.fn(),
}));

vi.mock("@/lib/db/mongoose", () => ({
  connectDB: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db/models", () => ({
  ConversationModel: {
    findById: () => ({
      select: () => ({
        maxTimeMS: () => ({
          lean: () => mockFindById(),
        }),
      }),
      maxTimeMS: () => ({
        lean: () => mockFindById(),
      }),
    }),
  },
  MessageModel: {
    find: vi.fn(),
    deleteMany: vi.fn(),
  },
  UserModel: {
    find: vi.fn(),
  },
  AuditLogModel: {
    create: vi.fn(),
  },
}));

import { POST as postPusherAuth } from "@/app/api/pusher/auth/route";
import { POST as postChatMessage } from "@/app/api/chat/messages/route";
import { GET as getAdminInbox } from "@/app/api/admin/inbox/route";
import { DELETE as deleteAdminConv } from "@/app/api/admin/inbox/[conversationId]/route";

describe("Phase 5: Real-Time Private Chat Security & Validation", () => {
  beforeEach(() => {
    mockRequireApiAuth.mockReset();
    mockRequireApiAdmin.mockReset();
    mockGetServerPusher.mockReset();
    mockFindById.mockReset();
  });

  it("validates image, PDF, and audio attachment magic bytes and rejects executables/HTML", () => {
    const pdf = new TextEncoder().encode("%PDF-1.7 sample pdf header");
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
    const ogg = new TextEncoder().encode("OggS\x00\x02sample");

    expect(detectChatAttachmentMime(pdf)).toBe("application/pdf");
    expect(detectChatAttachmentMime(jpeg)).toBe("image/jpeg");
    expect(detectChatAttachmentMime(webm)).toBe("audio/webm");
    expect(detectChatAttachmentMime(ogg)).toBe("audio/ogg");
    expect(detectChatAttachmentMime(html)).toBeNull();
  });

  it("validates chat message text limit, audio & file attachments, and https URLs", () => {
    expect(sendMessageSchema.safeParse({ text: "" }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ text: "a".repeat(2001) }).success).toBe(false);
    expect(
      sendMessageSchema.safeParse({
        text: "നമസ്കാരം, 1000 ബ്രോഷറുകൾക്ക് നിരക്ക് എത്രയാണ്?",
      }).success,
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        text: "[Service: Offset Printing]",
        attachments: [
          {
            url: "https://res.cloudinary.com/demo/video/upload/v1/voice.webm",
            cloudinaryPublicId: "thripura-offsets/chat/voice1",
            mimeType: "audio/webm",
            originalName: "voice-note.webm",
            sizeBytes: 32768,
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        text: "",
        attachments: [
          {
            url: "javascript:alert(1)",
            cloudinaryPublicId: "chat/bad",
            mimeType: "application/pdf",
            originalName: "xss.pdf",
            sizeBytes: 1024,
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("prevents Pusher private channel IDOR and blocks non-admins from admin inbox channel", async () => {
    mockGetServerPusher.mockReturnValue({
      authorizeChannel: vi.fn().mockReturnValue({ auth: "ok" }),
    });
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      user: {
        id: "user_a_id",
        role: "user",
        name: "User A",
        email: "a@example.com",
        preferredLanguage: "en",
      },
    });

    // Non-admin trying private-admin-inbox
    const adminChanRes = await postPusherAuth(
      new Request("http://localhost:3010/api/pusher/auth", {
        method: "POST",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          socket_id: "123.456",
          channel_name: "private-admin-inbox",
        }),
      }),
    );
    expect(adminChanRes.status).toBe(403);

    // User A trying to subscribe to User B's conversation channel
    mockFindById.mockResolvedValue({ userId: { toString: () => "user_b_id" } });
    const otherConvRes = await postPusherAuth(
      new Request("http://localhost:3010/api/pusher/auth", {
        method: "POST",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          socket_id: "123.456",
          channel_name: "private-conversation-507f1f77bcf86cd799439011",
        }),
      }),
    );
    expect(otherConvRes.status).toBe(403);
  });

  it("blocks cross-user message IDOR and enforces admin RBAC on inbox deletion", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      user: {
        id: "user_a_id",
        role: "user",
        name: "User A",
        email: "a@example.com",
        preferredLanguage: "en",
      },
    });
    mockFindById.mockResolvedValue({ userId: { toString: () => "user_b_id" } });

    const idorMsgRes = await postChatMessage(
      new Request("http://localhost:3010/api/chat/messages", {
        method: "POST",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: "507f1f77bcf86cd799439011",
          text: "Sneaky read/write",
        }),
      }),
    );
    expect(idorMsgRes.status).toBe(403);

    mockRequireApiAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const inboxGetRes = await getAdminInbox(new Request("http://localhost:3010/api/admin/inbox"));
    expect(inboxGetRes.status).toBe(403);

    const deleteRes = await deleteAdminConv(
      new Request("http://localhost:3010/api/admin/inbox/507f1f77bcf86cd799439011", {
        method: "DELETE",
        headers: {
          host: "localhost:3010",
          origin: "http://localhost:3010",
        },
      }),
      { params: Promise.resolve({ conversationId: "507f1f77bcf86cd799439011" }) },
    );
    expect(deleteRes.status).toBe(403);
  });

  it("parses booked work order and order update chat messages cleanly for structured cards", () => {
    const booked = parseStructuredChatMessage(
      "[Booked Work Order: Multicolor Offset Printing]\nMobile: +91 9876543210 • Copies: 1000 • Due Date: 2026-12-20 • Specs: 300 GSM Matte\nPrint 1000 brochures in Malayalam.",
    );
    expect(booked).toEqual({
      kind: "work_order",
      serviceTitle: "Multicolor Offset Printing",
      mobile: "+91 9876543210",
      copies: "1000",
      dueDate: "2026-12-20",
      specs: "300 GSM Matte",
      note: "Print 1000 brochures in Malayalam.",
    });
    expect(formatStructuredDueDate("2026-12-20", "en")).toContain("2026");

    const update = parseStructuredChatMessage(
      "[Order Update — Multicolor Offset Printing: CONFIRMED]\nPayment: PARTIAL\nഓർഡർ സ്ഥിരീകരിച്ചു.",
    );
    expect(update).toEqual({
      kind: "order_update",
      serviceTitle: "Multicolor Offset Printing",
      status: "CONFIRMED",
      paymentStatus: "PARTIAL",
      note: "ഓർഡർ സ്ഥിരീകരിച്ചു.",
    });

    expect(parseStructuredChatMessage("Hello regular chat message")).toBeNull();
  });
});
