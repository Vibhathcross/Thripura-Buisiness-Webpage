import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { checkApiReadRateLimit } from "@/lib/security/rate-limit";
import { fetchConversationMessages, getOrCreateCustomerConversation } from "@/lib/chat/service";
import { serializeConversationForUser } from "@/lib/chat/serializers";
import { isPusherServerConfigured } from "@/lib/chat/pusher";

export async function GET(request: Request) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const readLimit = await checkApiReadRateLimit("chat-conv", authResult.user.id);
  if (!readLimit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const limitParam = Number.parseInt(url.searchParams.get("limit") ?? "25", 10);
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, limitParam)) : 25;

  const conversation = await getOrCreateCustomerConversation(authResult.user.id);
  const page = await fetchConversationMessages({
    conversationId: conversation._id.toString(),
    cursor,
    limit,
  });

  return NextResponse.json({
    conversation: serializeConversationForUser(conversation),
    messages: page.items,
    nextCursor: page.nextCursor,
    pusher: isPusherServerConfigured()
      ? {
          key: process.env.NEXT_PUBLIC_PUSHER_KEY?.trim() ?? "",
          cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim() || "ap2",
        }
      : null,
  });
}
