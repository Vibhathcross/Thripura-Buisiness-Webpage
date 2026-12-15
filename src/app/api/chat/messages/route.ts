import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkChatMessageRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { sendMessageSchema } from "@/lib/chat/schemas";
import { ConversationModel, type IConversation } from "@/lib/db/models";
import { connectDB } from "@/lib/db/mongoose";
import { createAndBroadcastMessage, getOrCreateCustomerConversation } from "@/lib/chat/service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const limit = await checkChatMessageRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many messages sent. Please wait a moment." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, sendMessageSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  let conversation: IConversation;
  let senderRole: "user" | "admin" = "user";

  if (parsed.data.conversationId) {
    await connectDB();
    const target = await ConversationModel.findById(parsed.data.conversationId)
      .maxTimeMS(5000)
      .lean<IConversation | null>();

    if (!target) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    if (authResult.user.role === "admin") {
      conversation = target;
      senderRole = target.userId.toString() === authResult.user.id ? "user" : "admin";
    } else if (target.userId.toString() === authResult.user.id) {
      conversation = target;
      senderRole = "user";
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    conversation = await getOrCreateCustomerConversation(authResult.user.id);
    senderRole = "user";
  }

  const message = await createAndBroadcastMessage({
    conversation,
    sender: authResult.user,
    senderRole,
    text: parsed.data.text,
    attachments: parsed.data.attachments,
  });

  return NextResponse.json({ message }, { status: 201 });
}
