import { trusted } from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel, VerificationTokenModel } from "@/lib/db/models";
import { constantTimeEqual, hashToken } from "@/lib/auth/tokens";
import { attachRegisteredCookie } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkVerifyEmailRateLimit } from "@/lib/security/rate-limit";
import { getClientIp, parseSafeJsonBody } from "@/lib/security/sanitize";

const verifyEmailSchema = z
  .object({
    token: z.string().trim().min(20).max(256),
  })
  .strict();

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rateLimit = await checkVerifyEmailRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please try again later." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, verifyEmailSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: "Invalid verification token" }, { status: 400 });
  }

  const tokenHash = hashToken(parsed.data.token);
  await connectDB();

  const record = await VerificationTokenModel.findOne({
    tokenHash: { $eq: tokenHash },
    expires: trusted({ $gt: new Date() }),
  }).maxTimeMS(5000);

  if (!record || !constantTimeEqual(record.tokenHash, tokenHash)) {
    return NextResponse.json(
      { error: "Verification link is invalid or has expired." },
      { status: 400 },
    );
  }

  const user = await UserModel.findOne({ email: { $eq: record.identifier } });
  if (!user) {
    await VerificationTokenModel.deleteMany({ identifier: { $eq: record.identifier } });
    return NextResponse.json(
      { error: "Verification link is invalid or has expired." },
      { status: 400 },
    );
  }

  if (!user.emailVerified) {
    user.emailVerified = new Date();
    await user.save();
  }

  await VerificationTokenModel.deleteMany({ identifier: { $eq: record.identifier } });

  return attachRegisteredCookie(NextResponse.json({ ok: true }));
}
