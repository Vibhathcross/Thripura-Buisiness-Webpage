import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkChatReadRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { markReadSchema } from "@/lib/chat/schemas";
import { ConversationModel, type IConversation } from "@/lib/db/models";
import { connectDB } from "@/lib/db/mongoose";
import { getOrCreateCustomerConversation, markMessagesRead } from "@/lib/chat/service";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const limit = await checkChatReadRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many read updates" }, { status: 429 });
  }

  const parsed = await parseSafeJsonBody(request, markReadSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  if (parsed.data.conversationId) {
    await connectDB();
    const conv = await ConversationModel.findById(parsed.data.conversationId)
      .maxTimeMS(5000)
      .lean<IConversation | null>();
    if (!conv) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    if (authResult.user.role === "admin") {
      await markMessagesRead({
        conversationId: conv._id.toString(),
        readerRole: conv.userId.toString() === authResult.user.id ? "user" : "admin",
      });
      return NextResponse.json({ ok: true });
    }

    if (conv.userId.toString() !== authResult.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await markMessagesRead({ conversationId: conv._id.toString(), readerRole: "user" });
    return NextResponse.json({ ok: true });
  }

  const ownConv = await getOrCreateCustomerConversation(authResult.user.id);
  await markMessagesRead({ conversationId: ownConv._id.toString(), readerRole: "user" });
  return NextResponse.json({ ok: true });
}
