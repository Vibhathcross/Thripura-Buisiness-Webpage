import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkPusherAuthRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody, readTextWithLimit } from "@/lib/security/sanitize";
import { isValidObjectId } from "@/lib/admin/schemas";
import { connectDB } from "@/lib/db/mongoose";
import { ConversationModel } from "@/lib/db/models";
import { ADMIN_INBOX_CHANNEL, getServerPusher } from "@/lib/chat/pusher";

const MAX_PUSHER_AUTH_BYTES = 8 * 1024;
const pusherAuthBodySchema = z
  .object({
    socket_id: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .regex(/^\d+\.\d+$/, "Invalid socket ID"),
    channel_name: z
      .string()
      .trim()
      .min(3)
      .max(128)
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid channel name"),
  })
  .strict();

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const rateLimit = await checkPusherAuthRateLimit(authResult.user.id);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Too many auth requests" }, { status: 429 });
  }

  const pusher = getServerPusher();
  if (!pusher) {
    return NextResponse.json({ error: "Pusher not configured" }, { status: 503 });
  }

  let socketId = "";
  let channelName = "";
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const parsed = await parseSafeJsonBody(request, pusherAuthBodySchema, MAX_PUSHER_AUTH_BYTES);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    socketId = parsed.data.socket_id;
    channelName = parsed.data.channel_name;
  } else {
    const bodyText = await readTextWithLimit(request, MAX_PUSHER_AUTH_BYTES);
    if (!bodyText.ok) {
      return NextResponse.json({ error: bodyText.error }, { status: bodyText.status });
    }
    const params = new URLSearchParams(bodyText.text);
    const parsed = pusherAuthBodySchema.safeParse({
      socket_id: params.get("socket_id") ?? "",
      channel_name: params.get("channel_name") ?? "",
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid Pusher auth request" }, { status: 400 });
    }
    socketId = parsed.data.socket_id;
    channelName = parsed.data.channel_name;
  }

  if (channelName === ADMIN_INBOX_CHANNEL) {
    if (authResult.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const authResponse = pusher.authorizeChannel(socketId, channelName);
    return NextResponse.json(authResponse);
  }

  const prefix = "private-conversation-";
  if (!channelName.startsWith(prefix)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const conversationId = channelName.slice(prefix.length);
  if (!isValidObjectId(conversationId)) {
    return NextResponse.json({ error: "Invalid conversation channel" }, { status: 400 });
  }

  await connectDB();
  const conv = await ConversationModel.findById(conversationId)
    .select("userId")
    .maxTimeMS(5000)
    .lean();
  if (!conv) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  if (authResult.user.role !== "admin" && conv.userId.toString() !== authResult.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const authResponse = pusher.authorizeChannel(socketId, channelName);
  return NextResponse.json(authResponse);
}
