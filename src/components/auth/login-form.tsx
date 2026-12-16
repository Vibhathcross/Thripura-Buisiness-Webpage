"use client";

import { useEffect, useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { AlertCircle, LogIn } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { sanitizeRedirectPath } from "@/lib/security/sanitize";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { TurnstileWidget } from "@/components/auth/turnstile-widget";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

export interface LoginLabels {
  title: string;
  subtitle: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  showPassword: string;
  hidePassword: string;
  rememberMe: string;
  forgotPasswordLink: string;
  signInButton: string;
  continueWithGoogle: string;
  googleNotConfiguredHint: string;
  orContinueWith: string;
  noAccountPrompt: string;
  registerLink: string;
  invalidCredentialsError: string;
  emailNotVerifiedError: string;
  accountLockedError: string;
  rateLimitedError: string;
  turnstileRequiredError: string;
  oauthUnverifiedError: string;
  turnstileDevNote: string;
}

export function LoginForm({
  locale,
  labels,
  initialErrorCode,
  callbackUrl,
  initialGoogleEnabled = false,
  initialTurnstileSiteKey = "",
}: {
  locale: AppLocale;
  labels: LoginLabels;
  initialErrorCode?: string;
  callbackUrl?: string;
  initialGoogleEnabled?: boolean;
  initialTurnstileSiteKey?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [googleEnabled, setGoogleEnabled] = useState(initialGoogleEnabled);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(initialTurnstileSiteKey);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialErrorCode === "OAuthAccountNotLinked" ? labels.oauthUnverifiedError : null,
  );

  useEffect(() => {
    let active = true;
    fetch("/api/auth/login-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleEnabled?: boolean; turnstileSiteKey?: string } | null) => {
        if (!active || !data) return;
        setGoogleEnabled(Boolean(data.googleEnabled));
        setTurnstileSiteKey(data.turnstileSiteKey ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const safeCallback = sanitizeRedirectPath(callbackUrl, `/${locale}/dashboard`);

  const mapAuthError = (code?: string | null): string => {
    switch (code) {
      case "email_not_verified":
        return labels.emailNotVerifiedError;
      case "account_locked":
        return labels.accountLockedError;
      case "rate_limited":
        return labels.rateLimitedError;
      case "turnstile_required":
        setShowTurnstile(true);
        return labels.turnstileRequiredError;
      default:
        return labels.invalidCredentialsError;
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        rememberMe: rememberMe ? "true" : "false",
        turnstileToken: showTurnstile ? turnstileToken : "",
        redirect: false,
        callbackUrl: safeCallback,
      });

      if (res?.error) {
        setErrorMessage(mapAuthError(res.code));
        if (showTurnstile) {
          setTurnstileResetSignal((n) => n + 1);
        }
        return;
      }

      router.replace(safeCallback.replace(/^\/(en|ml)/, "") || "/dashboard");
      router.refresh();
    } catch {
      setErrorMessage(labels.invalidCredentialsError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">{labels.title}</CardTitle>
        <CardDescription>{labels.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            maxLength={254}
            required
            label={labels.email}
            placeholder={labels.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            maxLength={128}
            required
            label={labels.password}
            showLabel={labels.showPassword}
            hideLabel={labels.hidePassword}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <label className="inline-flex min-h-11 items-center gap-2.5 py-1 cursor-pointer text-foreground-secondary">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="size-5 sm:size-4 rounded border-border-strong"
              />
              <span>{labels.rememberMe}</span>
            </label>
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              {labels.forgotPasswordLink}
            </Link>
          </div>

          {showTurnstile ? (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              onTokenChange={setTurnstileToken}
              resetSignal={turnstileResetSignal}
              devNote={labels.turnstileDevNote}
            />
          ) : null}

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            <LogIn className="size-4" aria-hidden="true" />
            <span>{labels.signInButton}</span>
          </Button>
        </form>

        <GoogleAuthButton
          enabled={googleEnabled}
          callbackUrl={safeCallback}
          label={labels.continueWithGoogle}
          orLabel={labels.orContinueWith}
          notConfiguredHint={labels.googleNotConfiguredHint}
        />

        <p className="text-center text-sm text-foreground-secondary">
          {labels.noAccountPrompt}{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            {labels.registerLink}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
