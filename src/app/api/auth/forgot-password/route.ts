import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { PasswordResetTokenModel, UserModel } from "@/lib/db/models";
import { getEnv } from "@/lib/env";
import { forgotPasswordSchema } from "@/lib/auth/schemas";
import { generateOpaqueToken, hashToken } from "@/lib/auth/tokens";
import { sendPasswordResetEmail } from "@/lib/email/mailer";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkForgotPasswordRateLimit } from "@/lib/security/rate-limit";
import { getClientIp, parseSafeJsonBody } from "@/lib/security/sanitize";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

const GENERIC_RESPONSE = {
  ok: true,
  message: "If an account exists for that email, a password reset link has been sent.",
};

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const parsed = await parseSafeJsonBody(request, forgotPasswordSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const { email, locale, turnstileToken } = parsed.data;
  const rateLimit = await checkForgotPasswordRateLimit(ip, email);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 },
    );
  }

  const turnstile = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstile.success) {
    return NextResponse.json(
      { error: turnstile.error ?? "Verification challenge failed" },
      { status: 400 },
    );
  }

  await connectDB();
  const user = await UserModel.findOne({ email: { $eq: email } }).maxTimeMS(5000);

  if (user) {
    await PasswordResetTokenModel.deleteMany({ userId: user._id });

    const rawToken = generateOpaqueToken();
    const tokenHash = hashToken(rawToken);
    await PasswordResetTokenModel.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
      usedAt: null,
    });

    const targetLanguage = user.preferredLanguage ?? locale;
    const { NEXT_PUBLIC_APP_URL } = getEnv();
    const resetUrl = `${NEXT_PUBLIC_APP_URL}/${targetLanguage}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      language: targetLanguage,
    });
  }

  return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
}
