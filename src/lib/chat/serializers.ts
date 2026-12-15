import type { IConversation, IMessage } from "@/lib/db/models";

export interface ChatAttachmentDto {
  url: string;
  cloudinaryPublicId: string;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: "user" | "admin";
  text: string;
  attachments: ChatAttachmentDto[];
  createdAt: string;
  readAt: string | null;
}

export interface CustomerConversationSummaryDto {
  id: string;
  status: "open" | "resolved";
  unreadForUser: number;
  lastMessageAt: string;
}

export interface AdminConversationItemDto {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerLanguage: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadForAdmin: number;
  status: "open" | "resolved";
}

export function serializeMessage(doc: IMessage): ChatMessageDto {
  return {
    id: doc._id.toString(),
    conversationId: doc.conversationId.toString(),
    senderId: doc.senderId.toString(),
    senderRole: doc.senderRole,
    text: doc.text,
    attachments: (doc.attachments ?? []).map((a) => ({
      url: a.url,
      cloudinaryPublicId: a.cloudinaryPublicId,
      mimeType: a.mimeType,
      originalName: a.originalName,
      sizeBytes: a.sizeBytes,
    })),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    readAt: doc.readAt ? new Date(doc.readAt).toISOString() : null,
  };
}

export function serializeConversationForUser(doc: IConversation): CustomerConversationSummaryDto {
  return {
    id: doc._id.toString(),
    status: doc.status,
    unreadForUser: doc.unreadForUser ?? 0,
    lastMessageAt: doc.lastMessageAt
      ? new Date(doc.lastMessageAt).toISOString()
      : new Date().toISOString(),
  };
}
