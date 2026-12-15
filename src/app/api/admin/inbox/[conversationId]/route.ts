import { NextResponse } from "next/server";
import { guardAdminMutation } from "@/lib/admin/route-helpers";
import { isValidObjectId } from "@/lib/admin/schemas";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { conversationStatusSchema } from "@/lib/chat/schemas";
import { ConversationModel, MessageModel } from "@/lib/db/models";
import { logAdminAction } from "@/lib/admin/audit";
import { ADMIN_INBOX_CHANNEL, conversationChannelName, triggerChatEvent } from "@/lib/chat/pusher";
import { destroyCloudinaryAsset } from "@/lib/media/cloudinary";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const { conversationId } = await context.params;
  if (!isValidObjectId(conversationId)) {
    return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
  }

  const parsed = await parseSafeJsonBody(request, conversationStatusSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const updated = await ConversationModel.findByIdAndUpdate(
    conversationId,
    { $set: { status: parsed.data.status } },
    { returnDocument: "after" },
  )
    .maxTimeMS(5000)
    .lean();

  if (!updated) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  await logAdminAction({
    user: guard.user,
    action: `chat.${parsed.data.status}`,
    targetType: "chat",
    targetId: conversationId,
    request,
  });

  await triggerChatEvent(
    [conversationChannelName(conversationId), ADMIN_INBOX_CHANNEL],
    "status-updated",
    {
      conversationId,
      status: updated.status,
    },
  );

  return NextResponse.json({ status: updated.status });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const { conversationId } = await context.params;
  if (!isValidObjectId(conversationId)) {
    return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
  }

  const conv = await ConversationModel.findById(conversationId).maxTimeMS(5000).lean();
  if (!conv) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const messageDocs = await MessageModel.find({ conversationId })
    .select("attachments")
    .maxTimeMS(5000)
    .lean();

  const attachmentAssets = messageDocs.flatMap((m) =>
    (m.attachments ?? [])
      .filter((a) => Boolean(a.cloudinaryPublicId))
      .map((a) => ({ publicId: a.cloudinaryPublicId, mimeType: a.mimeType })),
  );

  await Promise.all([
    MessageModel.deleteMany({ conversationId }).maxTimeMS(5000),
    ConversationModel.findByIdAndDelete(conversationId).maxTimeMS(5000),
    ...attachmentAssets.map((asset) => destroyCloudinaryAsset(asset.publicId, asset.mimeType)),
  ]);

  await logAdminAction({
    user: guard.user,
    action: "chat.delete",
    targetType: "chat",
    targetId: conversationId,
    details: { customerUserId: conv.userId.toString(), deletedMessages: messageDocs.length },
    request,
  });

  await triggerChatEvent(
    [conversationChannelName(conversationId), ADMIN_INBOX_CHANNEL],
    "conversation-deleted",
    { conversationId },
  );

  return NextResponse.json({ ok: true });
}
