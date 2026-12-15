import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkTypingRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { typingEventSchema } from "@/lib/chat/schemas";
import { ConversationModel, type IConversation } from "@/lib/db/models";
import { connectDB } from "@/lib/db/mongoose";
import { conversationChannelName, triggerChatEvent } from "@/lib/chat/pusher";
import { getOrCreateCustomerConversation } from "@/lib/chat/service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const limit = await checkTypingRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return NextResponse.json({ ok: true });
  }

  const parsed = await parseSafeJsonBody(request, typingEventSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  let conversationId: string;
  let senderRole: "user" | "admin" = "user";

  if (parsed.data.conversationId) {
    await connectDB();
    const conv = await ConversationModel.findById(parsed.data.conversationId)
      .maxTimeMS(5000)
      .lean<IConversation | null>();
    if (!conv) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    if (authResult.user.role === "admin") {
      conversationId = conv._id.toString();
      senderRole = conv.userId.toString() === authResult.user.id ? "user" : "admin";
    } else if (conv.userId.toString() === authResult.user.id) {
      conversationId = conv._id.toString();
      senderRole = "user";
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    const conv = await getOrCreateCustomerConversation(authResult.user.id);
    conversationId = conv._id.toString();
  }

  await triggerChatEvent(conversationChannelName(conversationId), "typing", {
    senderRole,
    isTyping: parsed.data.isTyping,
  });

  return NextResponse.json({ ok: true });
}
