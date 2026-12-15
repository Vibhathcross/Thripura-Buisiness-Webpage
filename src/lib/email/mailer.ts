import { Resend } from "resend";
import nodemailer from "nodemailer";
import { getEnv } from "@/lib/env";
import type { SupportedLanguage } from "@/lib/db/models";

export interface OutboundEmailRecord {
  to: string;
  subject: string;
  language: SupportedLanguage;
  actionUrl: string;
  kind: "verify-email" | "password-reset" | "sign-in" | "broadcast";
  sentAt: Date;
}

declare global {
  var __devEmailOutbox: OutboundEmailRecord[] | undefined;
}

const devOutbox = globalThis.__devEmailOutbox ?? [];
globalThis.__devEmailOutbox = devOutbox;

export function getDevEmailOutbox(): OutboundEmailRecord[] {
  return [...devOutbox];
}

export function clearDevEmailOutbox(): void {
  devOutbox.length = 0;
}

function escapeHtml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildVerificationTemplate(
  name: string,
  verifyUrl: string,
  language: SupportedLanguage,
): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verifyUrl);

  if (language === "ml") {
    const subject = "ത്രിപുര ഓഫ്‌സെറ്റ്സ് — നിങ്ങളുടെ ഇമെയിൽ സ്ഥിരീകരിക്കുക";
    const text = `നമസ്കാരം ${name},\n\nത്രിപുര ഓഫ്‌സെറ്റ്സിൽ രജിസ്റ്റർ ചെയ്തതിന് നന്ദി. നിങ്ങളുടെ ഇമെയിൽ സ്ഥിരീകരിക്കാൻ താഴെയുള്ള ലിങ്ക് തുറക്കുക:\n${verifyUrl}\n\nഈ ലിങ്കിന് 24 മണിക്കൂർ കാലാവധിയുണ്ട്.`;
    const html = `
      <div style="font-family: 'Noto Sans Malayalam', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <h2 style="color: #0f2942;">ത്രിപുര ഓഫ്‌സെറ്റ്സ്</h2>
        <p>നമസ്കാരം ${safeName},</p>
        <p>നിങ്ങളുടെ അക്കൗണ്ട് സജീവമാക്കുന്നതിന് താഴെയുള്ള ബട്ടണിൽ ക്ലിക്ക് ചെയ്ത് ഇമെയിൽ സ്ഥിരീകരിക്കുക:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background-color: #c25e00; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">ഇമെയിൽ സ്ഥിരീകരിക്കുക</a>
        </p>
        <p style="font-size: 13px; color: #475569;">ഈ ലിങ്കിന് 24 മണിക്കൂർ കാലാവധിയുണ്ട്. നിങ്ങളല്ല ഇത് അഭ്യർത്ഥിച്ചതെങ്കിൽ ഈ സന്ദേശം അവഗണിക്കുക.</p>
      </div>
    `;
    return { subject, html, text };
  }

  const subject = "Thripura Offsets — Verify your email address";
  const text = `Hello ${name},\n\nThank you for registering with Thripura Offsets. Please verify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="color: #0f2942;">Thripura Offsets</h2>
      <p>Hello ${safeName},</p>
      <p>Thank you for registering with Thripura Offsets. Please verify your email address to activate your account:</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background-color: #c25e00; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">Verify Email</a>
      </p>
      <p style="font-size: 13px; color: #475569;">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
    </div>
  `;
  return { subject, html, text };
}

function buildPasswordResetTemplate(
  name: string,
  resetUrl: string,
  language: SupportedLanguage,
): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);

  if (language === "ml") {
    const subject = "ത്രിപുര ഓഫ്‌സെറ്റ്സ് — പാസ്‌വേഡ് പുനഃസജ്ജമാക്കുക";
    const text = `നമസ്കാരം ${name},\n\nനിങ്ങളുടെ പാസ്‌വേഡ് മാറ്റുന്നതിനായി താഴെയുള്ള ലിങ്ക് തുറക്കുക (30 മിനിറ്റ് കാലാവധി):\n${resetUrl}\n\nനിങ്ങളല്ല ഇത് അഭ്യർത്ഥിച്ചതെങ്കിൽ ഈ ഇമെയിൽ അവഗണിക്കുക.`;
    const html = `
      <div style="font-family: 'Noto Sans Malayalam', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <h2 style="color: #0f2942;">ത്രിപുര ഓഫ്‌സെറ്റ്സ്</h2>
        <p>നമസ്കാരം ${safeName},</p>
        <p>നിങ്ങളുടെ പാസ്‌വേഡ് പുനഃസജ്ജമാക്കാൻ താഴെയുള്ള ബട്ടണിൽ ക്ലിക്ക് ചെയ്യുക. ഈ ലിങ്കിന് 30 മിനിറ്റ് മാത്രമേ കാലാവധിയുള്ളൂ:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background-color: #0f2942; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">പുതിയ പാസ്‌വേഡ് നൽകുക</a>
        </p>
        <p style="font-size: 13px; color: #475569;">നിങ്ങളല്ല ഇത് അഭ്യർത്ഥിച്ചതെങ്കിൽ ഈ സന്ദേശം അവഗണിക്കുക.</p>
      </div>
    `;
    return { subject, html, text };
  }

  const subject = "Thripura Offsets — Reset your password";
  const text = `Hello ${name},\n\nClick the link below to set a new password (expires in 30 minutes):\n${resetUrl}\n\nIf you did not request a password reset, please ignore this email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="color: #0f2942;">Thripura Offsets</h2>
      <p>Hello ${safeName},</p>
      <p>Click the button below to choose a new password. This link is single-use and expires in 30 minutes:</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background-color: #0f2942; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">Reset Password</a>
      </p>
      <p style="font-size: 13px; color: #475569;">If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  `;
  return { subject, html, text };
}

async function deliverEmail({
  to,
  subject,
  html,
  text,
  language,
  actionUrl,
  kind,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
  language: SupportedLanguage;
  actionUrl: string;
  kind: "verify-email" | "password-reset" | "sign-in";
}): Promise<void> {
  const env = getEnv();

  devOutbox.push({ to, subject, language, actionUrl, kind, sentAt: new Date() });
  if (devOutbox.length > 25) {
    devOutbox.shift();
  }

  const isLocalhostApp =
    env.NEXT_PUBLIC_APP_URL.startsWith("http://localhost") ||
    env.NEXT_PUBLIC_APP_URL.startsWith("http://127.0.0.1");

  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) {
    const resend = new Resend(env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });
    if (!error) {
      return;
    }
    if (!isLocalhostApp && env.NODE_ENV === "production") {
      throw new Error(`Resend delivery failed: ${error.message}`);
    }
    console.warn(`[RESEND FALLBACK:${kind}:${language}] ${error.message}; actionUrl=${actionUrl}`);
    return;
  }

  if (env.EMAIL_PROVIDER === "smtp" && env.SMTP_HOST) {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });
    return;
  }

  if (env.NODE_ENV === "production" && !isLocalhostApp) {
    throw new Error("Email provider is not configured for production.");
  }

  // In development/test without external email keys, log URL locally so dev verification is testable
  console.info(
    `[DEV EMAIL:${kind}:${language}] to=${to} subject="${subject}" actionUrl=${actionUrl}`,
  );
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
  language: SupportedLanguage;
}): Promise<void> {
  const tpl = buildVerificationTemplate(params.name, params.verifyUrl, params.language);
  await deliverEmail({
    to: params.to,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    language: params.language,
    actionUrl: params.verifyUrl,
    kind: "verify-email",
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  language: SupportedLanguage;
}): Promise<void> {
  const tpl = buildPasswordResetTemplate(params.name, params.resetUrl, params.language);
  await deliverEmail({
    to: params.to,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    language: params.language,
    actionUrl: params.resetUrl,
    kind: "password-reset",
  });
}

export async function sendSignInNotificationEmail(params: {
  to: string;
  name: string;
  language: SupportedLanguage;
  provider: "google" | "credentials";
  dashboardUrl: string;
  resetUrl: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeDashboard = escapeHtml(params.dashboardUrl);
  const safeReset = escapeHtml(params.resetUrl);
  const timeStr = new Intl.DateTimeFormat(params.language === "ml" ? "ml-IN" : "en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const methodEn = params.provider === "google" ? "Google Sign-In" : "Email & Password";
  const methodMl = params.provider === "google" ? "ഗൂഗിൾ സൈൻ-ഇൻ" : "ഇമെയിലും പാസ്‌വേഡും";

  const subject =
    params.language === "ml"
      ? "ത്രിപുര ഓഫ്‌സെറ്റ്സ് — പുതിയ അക്കൗണ്ട് ലോഗിൻ അറിയിപ്പ്"
      : "Thripura Offsets — New Sign-In to Your Account";

  const text =
    params.language === "ml"
      ? `നമസ്കാരം ${params.name},\n\nനിങ്ങളുടെ ത്രിപുര ഓഫ്‌സെറ്റ്സ് അക്കൗണ്ടിലേക്ക് (${methodMl}) ${timeStr} (IST) സമയത്ത് പുതിയ ലോഗിൻ നടന്നിട്ടുണ്ട്.\n\nഡാഷ്ബോർഡ് തുറക്കുക: ${params.dashboardUrl}\nഇത് നിങ്ങളല്ലെങ്കിൽ ഉടൻ പാസ്‌വേഡ് മാറ്റുക: ${params.resetUrl}`
      : `Hello ${params.name},\n\nA new sign-in (${methodEn}) to your Thripura Offsets account occurred on ${timeStr} (IST).\n\nOpen Dashboard: ${params.dashboardUrl}\nIf this wasn't you, reset your password immediately: ${params.resetUrl}`;

  const html =
    params.language === "ml"
      ? `
      <div style="font-family: 'Noto Sans Malayalam', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <h2 style="color: #0f2942;">ത്രിപുര ഓഫ്‌സെറ്റ്സ്</h2>
        <p>നമസ്കാരം ${safeName},</p>
        <p>നിങ്ങളുടെ അക്കൗണ്ടിലേക്ക് <strong>${escapeHtml(methodMl)}</strong> വഴി പുതിയ സൈൻ-ഇൻ നടന്നിട്ടുണ്ട് (${escapeHtml(timeStr)} IST).</p>
        <p style="margin: 24px 0;">
          <a href="${safeDashboard}" style="background-color: #0f2942; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">ഡാഷ്ബോർഡ് തുറക്കുക</a>
        </p>
        <p style="font-size: 13px; color: #475569;">ഇത് നിങ്ങളല്ലെങ്കിൽ ഉടൻ <a href="${safeReset}" style="color: #c25e00;">പാസ്‌വേഡ് പുനഃസജ്ജമാക്കുക</a>.</p>
      </div>
    `
      : `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <h2 style="color: #0f2942;">Thripura Offsets</h2>
        <p>Hello ${safeName},</p>
        <p>There was a new sign-in (<strong>${escapeHtml(methodEn)}</strong>) to your Thripura Offsets account on ${escapeHtml(timeStr)} IST.</p>
        <p style="margin: 24px 0;">
          <a href="${safeDashboard}" style="background-color: #0f2942; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">Open Dashboard</a>
        </p>
        <p style="font-size: 13px; color: #475569;">If this wasn't you, please <a href="${safeReset}" style="color: #c25e00;">reset your password</a> immediately.</p>
      </div>
    `;

  await deliverEmail({
    to: params.to,
    subject,
    html,
    text,
    language: params.language,
    actionUrl: params.dashboardUrl,
    kind: "sign-in",
  });
}

function buildBroadcastTemplate({
  recipientName,
  subject,
  message,
  language,
  ctaLabel,
  ctaUrl,
}: {
  recipientName: string;
  subject: string;
  message: string;
  language: SupportedLanguage;
  ctaLabel?: string;
  ctaUrl?: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(recipientName);
  const safeSubject = escapeHtml(subject);
  const safeBodyHtml = escapeHtml(message).replace(/\r?\n/g, "<br />");
  const cleanCtaLabel = ctaLabel?.trim() ?? "";
  const cleanCtaUrl = ctaUrl?.trim() ?? "";
  const brandTitle = language === "ml" ? "ത്രിപുര ഓഫ്‌സെറ്റ്സ്" : "Thripura Offsets";
  const greeting = language === "ml" ? `നമസ്കാരം ${safeName},` : `Hello ${safeName},`;
  const textGreeting = language === "ml" ? `നമസ്കാരം ${recipientName},` : `Hello ${recipientName},`;
  const footerNote =
    language === "ml"
      ? "ത്രിപുര ഓഫ്‌സെറ്റ്സിൽ രജിസ്റ്റർ ചെയ്ത ഉപഭോക്താവിന് അയച്ച അപ്‌ഡേറ്റ് സന്ദേശം."
      : "You received this update as a registered customer of Thripura Offsets.";

  const buttonHtml =
    cleanCtaLabel && cleanCtaUrl
      ? `<p style="margin: 24px 0;"><a href="${escapeHtml(cleanCtaUrl)}" style="display:inline-block;background-color:#c25e00;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">${escapeHtml(cleanCtaLabel)}</a></p>`
      : "";

  const html = `
    <div style="font-family: 'Noto Sans Malayalam', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #0f172a; line-height: 1.7; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #0f2942; margin: 0 0 8px 0;">${brandTitle}</h2>
      <p style="font-size: 13px; color: #64748b; margin: 0 0 20px 0;">${safeSubject}</p>
      <p style="margin: 0 0 12px 0;">${greeting}</p>
      <div style="font-size: 15px; color: #1e293b; margin: 0 0 16px 0;">${safeBodyHtml}</div>
      ${buttonHtml}
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 14px 0;" />
      <p style="font-size: 12px; color: #64748b; margin: 0;">${footerNote}</p>
    </div>
  `;

  const textCta = cleanCtaLabel && cleanCtaUrl ? `\n\n${cleanCtaLabel}: ${cleanCtaUrl}` : "";
  const text = `${brandTitle}\n\n${textGreeting}\n\n${message}${textCta}\n\n--\n${footerNote}`;

  return { subject, html, text };
}

export async function sendAdminBroadcastEmail(params: {
  to: string;
  recipientName: string;
  subject: string;
  message: string;
  language: SupportedLanguage;
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const env = getEnv();
  const tpl = buildBroadcastTemplate(params);
  const actionUrl = params.ctaUrl?.trim() ?? "";

  devOutbox.push({
    to: params.to,
    subject: tpl.subject,
    language: params.language,
    actionUrl,
    kind: "broadcast",
    sentAt: new Date(),
  });
  if (devOutbox.length > 50) {
    devOutbox.shift();
  }

  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) {
    try {
      const resend = new Resend(env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: env.EMAIL_FROM,
        to: params.to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
      if (!error) {
        return { ok: true };
      }
      return { ok: false, error: error.message };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Resend delivery failed" };
    }
  }

  if (env.EMAIL_PROVIDER === "smtp" && env.SMTP_HOST) {
    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth:
          env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      });
      await transporter.sendMail({
        from: env.EMAIL_FROM,
        to: params.to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "SMTP delivery failed" };
    }
  }

  console.info(
    `[DEV BROADCAST:${params.language}] to=${params.to} subject="${tpl.subject}" actionUrl=${actionUrl}`,
  );
  return { ok: true };
}
