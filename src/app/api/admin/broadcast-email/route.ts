import { trusted } from "mongoose";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { guardAdminMutation } from "@/lib/admin/route-helpers";
import { adminBroadcastEmailSchema } from "@/lib/admin/schemas";
import { logAdminAction } from "@/lib/admin/audit";
import { connectDB } from "@/lib/db/mongoose";
import { AuditLogModel, UserModel, type SupportedLanguage } from "@/lib/db/models";
import { sendAdminBroadcastEmail } from "@/lib/email/mailer";
import { getEnv } from "@/lib/env";
import { checkAdminBroadcastEmailRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";

function resolveAbsoluteActionUrl(
  appUrl: string,
  locale: SupportedLanguage,
  rawUrl: string,
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) {
    const base = appUrl.replace(/\/+$/, "");
    const prefixed =
      trimmed.startsWith("/en/") ||
      trimmed.startsWith("/ml/") ||
      trimmed === "/en" ||
      trimmed === "/ml"
        ? trimmed
        : `/${locale}${trimmed}`;
    return `${base}${prefixed}`;
  }
  return trimmed;
}

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();

  const [verifiedUsersCount, allUsersCount, recentLogs] = await Promise.all([
    UserModel.countDocuments({
      role: { $eq: "user" },
      emailVerified: trusted({ $ne: null }),
    }).maxTimeMS(5000),
    UserModel.countDocuments({ role: { $eq: "user" } }).maxTimeMS(5000),
    AuditLogModel.find({ action: { $eq: "email.broadcast" } })
      .sort({ createdAt: -1 })
      .limit(10)
      .maxTimeMS(5000)
      .lean(),
  ]);

  const env = getEnv();
  const providerConfigured = Boolean(
    (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) ||
    (env.EMAIL_PROVIDER === "smtp" && env.SMTP_HOST),
  );

  return NextResponse.json({
    verifiedUsersCount,
    allUsersCount,
    provider: env.EMAIL_PROVIDER,
    providerConfigured,
    recentBroadcasts: recentLogs.map((log) => ({
      id: log._id.toString(),
      createdAt: log.createdAt ? new Date(log.createdAt).toISOString() : null,
      details: log.details ?? {},
    })),
  });
}

export async function POST(request: Request) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const limit = await checkAdminBroadcastEmailRateLimit(guard.user.id);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Broadcast rate limit reached. Please wait before sending another campaign." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, adminBroadcastEmailSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const { subject, message, audience, includeAdminSelf, ctaLabel, ctaUrl } = parsed.data;
  await connectDB();

  const filter: Record<string, unknown> = {
    role: { $eq: "user" },
  };
  if (audience === "verified") {
    filter.emailVerified = trusted({ $ne: null });
  }

  const userRows = await UserModel.find(filter)
    .select("email name preferredLanguage")
    .sort({ createdAt: -1 })
    .limit(500)
    .maxTimeMS(5000)
    .lean();

  const recipientMap = new Map<
    string,
    { email: string; name: string; preferredLanguage: SupportedLanguage }
  >();

  for (const row of userRows) {
    const email = row.email?.trim().toLowerCase();
    if (!email) continue;
    recipientMap.set(email, {
      email,
      name: row.name?.trim() || "Customer",
      preferredLanguage: row.preferredLanguage === "ml" ? "ml" : "en",
    });
  }

  if (includeAdminSelf && guard.user.email) {
    const adminEmail = guard.user.email.trim().toLowerCase();
    if (!recipientMap.has(adminEmail)) {
      recipientMap.set(adminEmail, {
        email: adminEmail,
        name: guard.user.name || "Admin",
        preferredLanguage: guard.user.preferredLanguage === "ml" ? "ml" : "en",
      });
    }
  }

  const recipients = Array.from(recipientMap.values());
  if (recipients.length === 0) {
    return NextResponse.json(
      { error: "No matching registered user emails found for the selected audience." },
      { status: 400 },
    );
  }

  const env = getEnv();
  let sentCount = 0;
  let failedCount = 0;
  const sampleErrors: string[] = [];

  for (let idx = 0; idx < recipients.length; idx += 1) {
    const recipient = recipients[idx];
    if (!recipient) continue;
    const resolvedCta = resolveAbsoluteActionUrl(
      env.NEXT_PUBLIC_APP_URL,
      recipient.preferredLanguage,
      ctaUrl,
    );
    const result = await sendAdminBroadcastEmail({
      to: recipient.email,
      recipientName: recipient.name,
      subject,
      message,
      language: recipient.preferredLanguage,
      ctaLabel,
      ctaUrl: resolvedCta,
    });

    if (result.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      if (sampleErrors.length < 3 && !sampleErrors.includes(result.error)) {
        sampleErrors.push(result.error);
      }
    }

    // Pace Resend requests slightly if sending multiple live emails
    if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY && idx < recipients.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  await logAdminAction({
    user: guard.user,
    action: "email.broadcast",
    targetType: "email",
    targetId: audience,
    details: {
      audience,
      subject,
      totalRecipients: recipients.length,
      sentCount,
      failedCount,
    },
    request,
  });

  return NextResponse.json({
    ok: sentCount > 0,
    totalRecipients: recipients.length,
    sentCount,
    failedCount,
    sampleErrors,
  });
}
