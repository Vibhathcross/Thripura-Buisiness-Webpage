import { trusted } from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { ConversationModel, MessageModel, type IConversation } from "@/lib/db/models";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { ADMIN_INBOX_CHANNEL, conversationChannelName, triggerChatEvent } from "@/lib/chat/pusher";
import {
  serializeConversationForUser,
  serializeMessage,
  type ChatAttachmentDto,
  type ChatMessageDto,
} from "@/lib/chat/serializers";

export async function getOrCreateCustomerConversation(userId: string): Promise<IConversation> {
  await connectDB();
  const doc = await ConversationModel.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        lastMessageAt: new Date(),
        lastMessagePreview: "",
        unreadForAdmin: 0,
        unreadForUser: 0,
        status: "open",
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  )
    .maxTimeMS(5000)
    .lean<IConversation>();

  if (!doc) {
    throw new Error("Failed to resolve user conversation");
  }
  return doc;
}

export async function fetchConversationMessages({
  conversationId,
  cursor,
  limit = 25,
}: {
  conversationId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<{ items: ChatMessageDto[]; nextCursor: string | null }> {
  await connectDB();
  const clampedLimit = Math.max(1, Math.min(50, limit));
  const query: Record<string, unknown> = { conversationId };

  if (cursor) {
    const cursorDate = new Date(cursor);
    if (!Number.isNaN(cursorDate.getTime())) {
      query.createdAt = trusted({ $lt: cursorDate });
    }
  }

  const docs = await MessageModel.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(clampedLimit + 1)
    .maxTimeMS(5000)
    .lean();

  const hasMore = docs.length > clampedLimit;
  const pageDocs = hasMore ? docs.slice(0, clampedLimit) : docs;
  const ordered = [...pageDocs].reverse().map(serializeMessage);
  const nextCursor = hasMore ? (ordered[0]?.createdAt ?? null) : null;

  return { items: ordered, nextCursor };
}

export async function createAndBroadcastMessage({
  conversation,
  sender,
  senderRole,
  text,
  attachments,
}: {
  conversation: IConversation;
  sender: AuthenticatedUser;
  senderRole: "user" | "admin";
  text: string;
  attachments: ChatAttachmentDto[];
}): Promise<ChatMessageDto> {
  await connectDB();

  const created = await MessageModel.create({
    conversationId: conversation._id,
    senderId: sender.id,
    senderRole,
    text,
    attachments,
    readAt: null,
  });

  const preview =
    text.trim().slice(0, 120) ||
    (attachments[0]?.originalName
      ? `[File] ${attachments[0].originalName}`.slice(0, 120)
      : "[File]");

  const incField = senderRole === "user" ? { unreadForAdmin: 1 } : { unreadForUser: 1 };

  const updatedConv = await ConversationModel.findByIdAndUpdate(
    conversation._id,
    {
      $set: {
        lastMessageAt: created.createdAt,
        lastMessagePreview: preview,
        status: "open",
      },
      $inc: incField,
    },
    { returnDocument: "after" },
  )
    .maxTimeMS(5000)
    .lean<IConversation | null>();

  const dto = serializeMessage(created);
  const channel = conversationChannelName(conversation._id.toString());

  await triggerChatEvent([channel, ADMIN_INBOX_CHANNEL], "new-message", {
    message: dto,
    conversation: updatedConv ? serializeConversationForUser(updatedConv) : null,
  });

  return dto;
}

export async function markMessagesRead({
  conversationId,
  readerRole,
}: {
  conversationId: string;
  readerRole: "user" | "admin";
}): Promise<void> {
  await connectDB();
  const senderToMark = readerRole === "user" ? "admin" : "user";
  const now = new Date();

  await Promise.all([
    MessageModel.updateMany(
      {
        conversationId,
        senderRole: { $eq: senderToMark },
        readAt: null,
      },
      { $set: { readAt: now } },
    ).maxTimeMS(5000),
    ConversationModel.updateOne(
      { _id: conversationId },
      {
        $set: readerRole === "user" ? { unreadForUser: 0 } : { unreadForAdmin: 0 },
      },
    ).maxTimeMS(5000),
  ]);

  await triggerChatEvent(conversationChannelName(conversationId), "messages-read", {
    conversationId,
    readerRole,
    readAt: now.toISOString(),
  });
}
