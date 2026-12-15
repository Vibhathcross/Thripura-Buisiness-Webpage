"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { evaluatePasswordStrength } from "@/lib/auth/password-policy";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/auth/password-input";
import {
  PasswordStrengthMeter,
  type PasswordStrengthLabels,
} from "@/components/auth/password-strength";

export interface ResetPasswordLabels {
  title: string;
  subtitle: string;
  newPassword: string;
  confirmPassword: string;
  showPassword: string;
  hidePassword: string;
  resetPasswordButton: string;
  resetSuccess: string;
  backToLogin: string;
  passwordsMismatchError: string;
  weakPasswordError: string;
  strength: PasswordStrengthLabels;
}

export function ResetPasswordForm({
  token,
  labels,
}: {
  token: string;
  labels: ResetPasswordLabels;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!evaluatePasswordStrength(password).isAcceptable) {
      setErrorMessage(labels.weakPasswordError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(labels.passwordsMismatchError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });
      const body = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErrorMessage(body.error ?? "Reset failed.");
        return;
      }
      setSuccess(true);
    } catch {
      setErrorMessage("Unable to reset password right now.");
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
          <p className="text-sm text-foreground-secondary">{labels.resetSuccess}</p>
          <Link
            href="/login"
            className="inline-block text-sm font-semibold text-primary hover:underline"
          >
            {labels.backToLogin}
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
      <CardContent className="space-y-4">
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
          <PasswordInput
            id="reset-password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            label={labels.newPassword}
            showLabel={labels.showPassword}
            hideLabel={labels.hidePassword}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <PasswordStrengthMeter password={password} labels={labels.strength} />

          <PasswordInput
            id="reset-confirm-password"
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

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            <KeyRound className="size-4" aria-hidden="true" />
            <span>{labels.resetPasswordButton}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
