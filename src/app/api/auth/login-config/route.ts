import { connection, NextResponse } from "next/server";
import { checkPublicConfigRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/sanitize";

export async function GET(request: Request) {
  await connection();
  const limit = await checkPublicConfigRateLimit(getClientIp(request));
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  return NextResponse.json({
    googleEnabled: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
    turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
  });
}
