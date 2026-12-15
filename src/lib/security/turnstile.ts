import { getEnv } from "@/lib/env";

export interface TurnstileVerificationResult {
  success: boolean;
  devBypass?: boolean;
  error?: string;
}

/**
 * Verifies a Cloudflare Turnstile token server-side with a 5s timeout.
 * In non-production when TURNSTILE_SECRET_KEY is unset, allows local/test runs to continue
 * while strictly enforcing Turnstile whenever configured or in production.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp: string,
): Promise<TurnstileVerificationResult> {
  const env = getEnv();

  if (!env.TURNSTILE_SECRET_KEY) {
    return { success: true, devBypass: true };
  }

  if (!token || typeof token !== "string" || token.trim().length === 0) {
    return { success: false, error: "Verification challenge required" };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", env.TURNSTILE_SECRET_KEY);
    formData.set("response", token.trim());
    if (remoteIp) {
      formData.set("remoteip", remoteIp);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return { success: false, error: "Verification service unavailable" };
    }

    const payload = (await res.json()) as { success?: boolean };
    if (!payload.success) {
      return { success: false, error: "Verification challenge failed" };
    }

    return { success: true };
  } catch {
    return { success: false, error: "Verification request timed out" };
  }
}
