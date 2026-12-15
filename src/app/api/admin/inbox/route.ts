import { trusted } from "mongoose";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { ConversationModel, UserModel } from "@/lib/db/models";
import { escapeRegex } from "@/lib/admin/route-helpers";
import type { AdminConversationItemDto } from "@/lib/chat/serializers";
import { isPusherServerConfigured } from "@/lib/chat/pusher";

export async function GET(request: Request) {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const statusParam = url.searchParams.get("status");

  await connectDB();

  let matchedUserIds: string[] | null = null;
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), "i");
    const matchedUsers = await UserModel.find({
      $or: [{ name: safeRegex }, { email: safeRegex }],
    })
      .select("_id")
      .limit(100)
      .maxTimeMS(5000)
      .lean();
    matchedUserIds = matchedUsers.map((u) => u._id.toString());
  }

  const filter: Record<string, unknown> = {};
  if (matchedUserIds !== null) {
    filter.userId = trusted({ $in: matchedUserIds });
  }
  if (statusParam === "open" || statusParam === "resolved") {
    filter.status = { $eq: statusParam };
  }

  const conversations = await ConversationModel.find(filter)
    .sort({ lastMessageAt: -1 })
    .limit(100)
    .maxTimeMS(5000)
    .lean();

  const userIds = Array.from(new Set(conversations.map((c) => c.userId.toString())));
  const users =
    userIds.length > 0
      ? await UserModel.find({ _id: trusted({ $in: userIds }) })
          .select("_id name email preferredLanguage")
          .maxTimeMS(5000)
          .lean()
      : [];

  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const items: AdminConversationItemDto[] = conversations.map((c) => {
    const u = userMap.get(c.userId.toString());
    return {
      id: c._id.toString(),
      userId: c.userId.toString(),
      customerName: u?.name ?? "Unknown User",
      customerEmail: u?.email ?? "",
      customerLanguage: u?.preferredLanguage ?? "en",
      lastMessageAt: c.lastMessageAt
        ? new Date(c.lastMessageAt).toISOString()
        : new Date().toISOString(),
      lastMessagePreview: c.lastMessagePreview ?? "",
      unreadForAdmin: c.unreadForAdmin ?? 0,
      status: c.status,
    };
  });

  const totalUnread = items.reduce((acc, item) => acc + item.unreadForAdmin, 0);

  return NextResponse.json({
    items,
    totalUnread,
    pusher: isPusherServerConfigured()
      ? {
          key: process.env.NEXT_PUBLIC_PUSHER_KEY?.trim() ?? "",
          cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim() || "ap2",
        }
      : null,
  });
}
