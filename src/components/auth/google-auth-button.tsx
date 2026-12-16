"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

function GoogleIcon() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.98-2.19-6.96-5.13H1.03v3.14C3.04 21.15 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.04 14.02A7.18 7.18 0 0 1 4.66 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.85 1.03 6.84l4.01 3.14c.98-2.94 3.72-5.23 6.96-5.23Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  enabled,
  callbackUrl,
  label,
  orLabel,
  notConfiguredHint,
}: {
  enabled: boolean;
  callbackUrl: string;
  label: string;
  orLabel: string;
  notConfiguredHint: string;
}) {
  const [redirecting, setRedirecting] = useState(false);

  const handleGoogleSignIn = () => {
    if (!enabled || redirecting) return;
    setRedirecting(true);
    void signIn("google", { callbackUrl }, { prompt: "select_account" }).catch(() => {
      setRedirecting(false);
    });
  };

  return (
    <div className="space-y-3 pt-1">
      <div className="relative flex items-center justify-center text-xs text-foreground-muted">
        <span className="border-t border-border w-full" />
        <span className="bg-surface px-3 whitespace-nowrap">{orLabel}</span>
        <span className="border-t border-border w-full" />
      </div>
      <Button
        type="button"
        variant="outline"
        size="lg"
        loading={redirecting}
        disabled={!enabled}
        title={!enabled ? notConfiguredHint : undefined}
        className="w-full"
        onClick={handleGoogleSignIn}
      >
        <GoogleIcon />
        <span>{label}</span>
      </Button>
      {!enabled ? (
        <p className="text-center text-xs text-foreground-muted">{notConfiguredHint}</p>
      ) : null}
    </div>
  );
}
