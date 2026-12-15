import Pusher from "pusher";

export const ADMIN_INBOX_CHANNEL = "private-admin-inbox";

export function conversationChannelName(conversationId: string): string {
  return `private-conversation-${conversationId}`;
}

let cachedPusher: Pusher | null = null;

export function isPusherServerConfigured(): boolean {
  return Boolean(
    process.env.PUSHER_APP_ID?.trim() &&
    process.env.NEXT_PUBLIC_PUSHER_KEY?.trim() &&
    process.env.PUSHER_SECRET?.trim(),
  );
}

export function getServerPusher(): Pusher | null {
  if (cachedPusher) return cachedPusher;
  const appId = process.env.PUSHER_APP_ID?.trim();
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY?.trim();
  const secret = process.env.PUSHER_SECRET?.trim();
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim() || "ap2";

  if (!appId || !key || !secret) {
    return null;
  }

  cachedPusher = new Pusher({
    appId,
    key,
    secret,
    cluster,
    useTLS: true,
  });
  return cachedPusher;
}

export async function triggerChatEvent(
  channels: string | string[],
  event: string,
  payload: unknown,
): Promise<void> {
  const pusher = getServerPusher();
  if (!pusher) return;

  try {
    await pusher.trigger(channels, event, payload);
  } catch {
    // MongoDB persistence already succeeded; client fallback sync handles transient push errors
  }
}
