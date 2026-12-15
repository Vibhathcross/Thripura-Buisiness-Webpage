import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel, VerificationTokenModel } from "@/lib/db/models";
import { getEnv } from "@/lib/env";
import { hashPassword } from "@/lib/auth/password";
import { registerSchema } from "@/lib/auth/schemas";
import { generateOpaqueToken, hashToken } from "@/lib/auth/tokens";
import { sendVerificationEmail } from "@/lib/email/mailer";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkRegisterRateLimit } from "@/lib/security/rate-limit";
import { getClientIp, parseSafeJsonBody } from "@/lib/security/sanitize";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { attachRegisteredCookie } from "@/lib/auth/guards";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rateLimit = await checkRegisterRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, registerSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const { name, email, password, preferredLanguage, turnstileToken } = parsed.data;
  const turnstile = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstile.success) {
    return NextResponse.json(
      { error: turnstile.error ?? "Verification challenge failed" },
      { status: 400 },
    );
  }

  await connectDB();
  const existing = await UserModel.findOne({ email: { $eq: email } }).maxTimeMS(5000);

  if (existing && existing.emailVerified) {
    // Do not overwrite verified accounts; return generic success to avoid email enumeration
    return NextResponse.json(
      {
        ok: true,
        message: "Registration received. Please check your email for verification instructions.",
      },
      { status: 201 },
    );
  }

  const passwordHash = await hashPassword(password);

  if (existing && !existing.emailVerified) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.preferredLanguage = preferredLanguage;
    existing.role = "user";
    await existing.save();
  } else {
    await UserModel.create({
      name,
      email,
      passwordHash,
      emailVerified: null,
      role: "user", // Admins can NEVER be created via public registration
      preferredLanguage,
      tokenVersion: 0,
    });
  }

  await VerificationTokenModel.deleteMany({ identifier: { $eq: email } });

  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  await VerificationTokenModel.create({
    identifier: email,
    tokenHash,
    expires: new Date(Date.now() + VERIFICATION_TTL_MS),
  });

  const { NEXT_PUBLIC_APP_URL } = getEnv();
  const verifyUrl = `${NEXT_PUBLIC_APP_URL}/${preferredLanguage}/verify-email?token=${encodeURIComponent(rawToken)}`;

  await sendVerificationEmail({
    to: email,
    name,
    verifyUrl,
    language: preferredLanguage,
  });

  return attachRegisteredCookie(
    NextResponse.json(
      {
        ok: true,
        message: "Registration received. Please check your email for verification instructions.",
      },
      { status: 201 },
    ),
  );
}
