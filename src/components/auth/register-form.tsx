"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, UserPlus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { evaluatePasswordStrength } from "@/lib/auth/password-policy";
import { isValidEmailAddress, isValidUnicodeName } from "@/lib/validation/rules";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import {
  PasswordStrengthMeter,
  type PasswordStrengthLabels,
} from "@/components/auth/password-strength";
import { TurnstileWidget } from "@/components/auth/turnstile-widget";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

export interface RegisterLabels {
  title: string;
  subtitle: string;
  fullName: string;
  fullNamePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  confirmPassword: string;
  showPassword: string;
  hidePassword: string;
  createAccountButton: string;
  continueWithGoogle: string;
  googleNotConfiguredHint: string;
  orContinueWith: string;
  haveAccountPrompt: string;
  loginLink: string;
  registerSuccess: string;
  passwordsMismatchError: string;
  weakPasswordError: string;
  turnstileDevNote: string;
  strength: PasswordStrengthLabels;
}

export function RegisterForm({
  locale,
  labels,
  initialGoogleEnabled = false,
  initialTurnstileSiteKey = "",
}: {
  locale: AppLocale;
  labels: RegisterLabels;
  initialGoogleEnabled?: boolean;
  initialTurnstileSiteKey?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [googleEnabled, setGoogleEnabled] = useState(initialGoogleEnabled);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(initialTurnstileSiteKey);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isValidUnicodeName(name)) {
      setErrorMessage("Please enter a valid full name (2–120 letters).");
      return;
    }

    if (!isValidEmailAddress(email)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (password.length > 128 || !evaluatePasswordStrength(password).isAcceptable) {
      setErrorMessage(labels.weakPasswordError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(labels.passwordsMismatchError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
          preferredLanguage: locale,
          turnstileToken,
        }),
      });

      const body = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErrorMessage(body.error ?? labels.weakPasswordError);
        setTurnstileResetSignal((n) => n + 1);
        return;
      }

      setSuccess(true);
    } catch {
      setErrorMessage("Unable to complete registration right now.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
            <span>{labels.title}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-foreground-secondary">{labels.registerSuccess}</p>
          <Link
            href="/login"
            className="inline-block text-sm font-semibold text-primary hover:underline"
          >
            {labels.loginLink}
          </Link>
        </CardContent>
      </Card>
    );
  }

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
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={120}
            label={labels.fullName}
            placeholder={labels.fullNamePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <Input
            id="register-email"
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
            id="register-password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            label={labels.password}
            showLabel={labels.showPassword}
            hideLabel={labels.hidePassword}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <PasswordStrengthMeter password={password} labels={labels.strength} />

          <PasswordInput
            id="register-confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            label={labels.confirmPassword}
            showLabel={labels.showPassword}
            hideLabel={labels.hidePassword}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={
              confirmPassword.length > 0 && confirmPassword !== password
                ? labels.passwordsMismatchError
                : undefined
            }
          />

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onTokenChange={setTurnstileToken}
            resetSignal={turnstileResetSignal}
            devNote={labels.turnstileDevNote}
          />

          <Button type="submit" variant="accent" size="lg" loading={submitting} className="w-full">
            <UserPlus className="size-4" aria-hidden="true" />
            <span>{labels.createAccountButton}</span>
          </Button>
        </form>

        <GoogleAuthButton
          enabled={googleEnabled}
          callbackUrl={`/${locale}/dashboard`}
          label={labels.continueWithGoogle}
          orLabel={labels.orContinueWith}
          notConfiguredHint={labels.googleNotConfiguredHint}
        />

        <p className="text-center text-sm text-foreground-secondary">
          {labels.haveAccountPrompt}{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            {labels.loginLink}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
