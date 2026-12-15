"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonClassName } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function VerifyEmailClient({
  token,
  labels,
}: {
  token: string;
  labels: {
    title: string;
    checking: string;
    success: string;
    error: string;
    backToLogin: string;
  };
}) {
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error",
  );

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (!cancelled) {
          setStatus(res.ok ? "success" : "error");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {status === "loading" ? (
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          ) : status === "success" ? (
            <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-5 text-danger" aria-hidden="true" />
          )}
          <span>{labels.title}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-foreground-secondary">
          {status === "loading"
            ? labels.checking
            : status === "success"
              ? labels.success
              : labels.error}
        </p>
        <Link href="/login" className={buttonClassName({ variant: "primary" })}>
          {labels.backToLogin}
        </Link>
      </CardContent>
    </Card>
  );
}
