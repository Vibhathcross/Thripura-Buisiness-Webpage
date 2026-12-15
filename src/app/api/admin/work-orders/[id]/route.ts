import { NextResponse } from "next/server";
import { guardAdminMutation } from "@/lib/admin/route-helpers";
import { isValidObjectId } from "@/lib/admin/schemas";
import { logAdminAction } from "@/lib/admin/audit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { ConversationModel, UserModel, WorkOrderModel } from "@/lib/db/models";
import { destroyCloudinaryAsset } from "@/lib/media/cloudinary";
import { createAndBroadcastMessage, getOrCreateCustomerConversation } from "@/lib/chat/service";
import { conversationChannelName, triggerChatEvent } from "@/lib/chat/pusher";
import { serializeWorkOrder, updateWorkOrderStatusSchema } from "@/lib/work-orders/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid work order ID" }, { status: 400 });
  }

  const parsed = await parseSafeJsonBody(request, updateWorkOrderStatusSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const setFields: Record<string, unknown> = {
    status: parsed.data.status,
    adminNote: parsed.data.adminNote,
  };
  if (parsed.data.paymentStatus !== undefined) {
    setFields.paymentStatus = parsed.data.paymentStatus;
  }
  if (parsed.data.quotedAmount !== undefined) {
    setFields.quotedAmount = parsed.data.quotedAmount;
  }
  if (parsed.data.paymentNote !== undefined) {
    setFields.paymentNote = parsed.data.paymentNote;
  }
  if (parsed.data.adminAttachments !== undefined) {
    setFields.adminAttachments = parsed.data.adminAttachments;
  }

  const updated = await WorkOrderModel.findByIdAndUpdate(
    id,
    { $set: setFields },
    { returnDocument: "after" },
  )
    .maxTimeMS(5000)
    .lean();

  if (!updated) {
    return NextResponse.json({ error: "Work order not found" }, { status: 404 });
  }

  const [customer, conv] = await Promise.all([
    UserModel.findById(updated.userId).select("name email").maxTimeMS(5000).lean(),
    ConversationModel.findOne({ userId: updated.userId }).select("_id").maxTimeMS(5000).lean(),
  ]);

  await logAdminAction({
    user: guard.user,
    action: `work_order.status_${parsed.data.status}`,
    targetType: "work_order",
    targetId: id,
    details: { status: parsed.data.status, adminNote: parsed.data.adminNote },
    request,
  });

  if (conv) {
    await triggerChatEvent(conversationChannelName(conv._id.toString()), "work-order-updated", {
      workOrderId: id,
      status: updated.status,
    });
  }

  const replyAttachments = parsed.data.adminAttachments ?? [];
  const paymentOrQuoteChanged =
    Boolean(parsed.data.paymentStatus) ||
    parsed.data.quotedAmount !== undefined ||
    Boolean(parsed.data.paymentNote);
  // Push status confirmation / payment / quote / optional text or voice reply into the customer's private chat
  if (
    parsed.data.status === "confirmed" ||
    parsed.data.adminNote ||
    replyAttachments.length > 0 ||
    paymentOrQuoteChanged
  ) {
    const customerConv = await getOrCreateCustomerConversation(updated.userId.toString());
    const serviceLabel = updated.serviceTitle?.en || "Service Order";
    const statusText = updated.status.replace("_", " ").toUpperCase();
    const quotePart =
      typeof updated.quotedAmount === "number"
        ? ` • Quote: ₹${updated.quotedAmount.toLocaleString("en-IN")}`
        : "";
    const paymentNotePart = updated.paymentNote ? ` (${updated.paymentNote})` : "";
    const paymentLine = `\nPayment: ${updated.paymentStatus.toUpperCase()}${quotePart}${paymentNotePart}`;
    const replyLine = parsed.data.adminNote ? `\n${parsed.data.adminNote}` : "";
    await createAndBroadcastMessage({
      conversation: customerConv,
      sender: guard.user,
      senderRole: "admin",
      text: `[Order Update — ${serviceLabel}: ${statusText}]${paymentLine}${replyLine}`.slice(
        0,
        2000,
      ),
      attachments: replyAttachments,
    });
  }

  return NextResponse.json({
    item: serializeWorkOrder(updated, customer),
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid work order ID" }, { status: 400 });
  }

  const deleted = await WorkOrderModel.findByIdAndDelete(id).maxTimeMS(5000).lean();
  if (!deleted) {
    return NextResponse.json({ error: "Work order not found" }, { status: 404 });
  }

  await Promise.all(
    [...(deleted.attachments ?? []), ...(deleted.adminAttachments ?? [])]
      .filter((a) => Boolean(a.cloudinaryPublicId))
      .map((a) => destroyCloudinaryAsset(a.cloudinaryPublicId, a.mimeType)),
  );

  await logAdminAction({
    user: guard.user,
    action: "work_order.delete",
    targetType: "work_order",
    targetId: id,
    request,
  });

  return NextResponse.json({ ok: true });
}
