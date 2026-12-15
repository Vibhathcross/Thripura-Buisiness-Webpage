"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form-field";
import { TurnstileWidget } from "@/components/auth/turnstile-widget";

export interface ForgotPasswordLabels {
  title: string;
  subtitle: string;
  email: string;
  emailPlaceholder: string;
  sendResetButton: string;
  forgotSuccess: string;
  backToLogin: string;
  turnstileDevNote: string;
}

export function ForgotPasswordForm({
  locale,
  labels,
}: {
  locale: AppLocale;
  labels: ForgotPasswordLabels;
}) {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileSiteKey, setTurnstileSiteKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/login-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { turnstileSiteKey?: string } | null) => {
        if (active && data) {
          setTurnstileSiteKey(data.turnstileSiteKey ?? "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          locale,
          turnstileToken,
        }),
      });
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  if (submitted) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
            <span>{labels.title}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-foreground-secondary">{labels.forgotSuccess}</p>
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
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="forgot-email"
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

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onTokenChange={setTurnstileToken}
            devNote={labels.turnstileDevNote}
          />

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            <Mail className="size-4" aria-hidden="true" />
            <span>{labels.sendResetButton}</span>
          </Button>
        </form>

        <p className="text-center text-sm">
          <Link href="/login" className="font-medium text-primary hover:underline">
            {labels.backToLogin}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
