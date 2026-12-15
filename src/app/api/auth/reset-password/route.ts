import { trusted } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { PasswordResetTokenModel, UserModel } from "@/lib/db/models";
import { hashPassword } from "@/lib/auth/password";
import { resetPasswordSchema } from "@/lib/auth/schemas";
import { constantTimeEqual, hashToken } from "@/lib/auth/tokens";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkResetPasswordRateLimit } from "@/lib/security/rate-limit";
import { getClientIp, parseSafeJsonBody } from "@/lib/security/sanitize";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rateLimit = await checkResetPasswordRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many reset attempts. Please try again later." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, resetPasswordSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const { token, password } = parsed.data;
  const tokenHash = hashToken(token);

  await connectDB();
  const resetDoc = await PasswordResetTokenModel.findOne({
    tokenHash: { $eq: tokenHash },
    usedAt: null,
    expiresAt: trusted({ $gt: new Date() }),
  }).maxTimeMS(5000);

  if (!resetDoc || !constantTimeEqual(resetDoc.tokenHash, tokenHash)) {
    return NextResponse.json(
      { error: "Reset link is invalid, already used, or expired." },
      { status: 400 },
    );
  }

  const user = await UserModel.findById(resetDoc.userId);
  if (!user) {
    return NextResponse.json(
      { error: "Reset link is invalid, already used, or expired." },
      { status: 400 },
    );
  }

  user.passwordHash = await hashPassword(password);
  // Invalidate all existing sessions across all devices
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.failedLoginCount = 0;
  user.lockUntil = null;
  if (!user.emailVerified) {
    user.emailVerified = new Date();
  }
  await user.save();

  resetDoc.usedAt = new Date();
  await resetDoc.save();
  await PasswordResetTokenModel.deleteMany({
    userId: user._id,
    _id: trusted({ $ne: resetDoc._id }),
  });

  return NextResponse.json({ ok: true });
}
