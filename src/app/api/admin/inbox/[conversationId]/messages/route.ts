import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { isValidObjectId } from "@/lib/admin/schemas";
import { connectDB } from "@/lib/db/mongoose";
import { ConversationModel } from "@/lib/db/models";
import { fetchConversationMessages, markMessagesRead } from "@/lib/chat/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const { conversationId } = await context.params;
  if (!isValidObjectId(conversationId)) {
    return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
  }

  await connectDB();
  const conv = await ConversationModel.findById(conversationId)
    .select("_id")
    .maxTimeMS(5000)
    .lean();
  if (!conv) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const limitParam = Number.parseInt(url.searchParams.get("limit") ?? "30", 10);
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, limitParam)) : 30;

  const [page] = await Promise.all([
    fetchConversationMessages({ conversationId, cursor, limit }),
    cursor ? Promise.resolve() : markMessagesRead({ conversationId, readerRole: "admin" }),
  ]);

  return NextResponse.json(page);
}
