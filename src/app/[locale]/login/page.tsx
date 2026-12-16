import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { LoginForm } from "@/components/auth/login-form";
import { SkeletonCard } from "@/components/ui/skeleton";

async function LoginContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const tAuth = await getTranslations({ locale, namespace: "Auth" });
  const tNav = await getTranslations({ locale, namespace: "Nav" });
  const resolved = await searchParams;
  const initialGoogleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );
  const initialTurnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  return (
    <LoginForm
      locale={locale}
      initialErrorCode={resolved.error}
      callbackUrl={resolved.callbackUrl}
      initialGoogleEnabled={initialGoogleEnabled}
      initialTurnstileSiteKey={initialTurnstileSiteKey}
      labels={{
        title: tAuth("loginTitle"),
        subtitle: tAuth("loginSubtitle"),
        email: tAuth("email"),
        emailPlaceholder: tAuth("emailPlaceholder"),
        password: tAuth("password"),
        showPassword: tAuth("showPassword"),
        hidePassword: tAuth("hidePassword"),
        rememberMe: tAuth("rememberMe"),
        forgotPasswordLink: tAuth("forgotPasswordLink"),
        signInButton: tAuth("signInButton"),
        continueWithGoogle: tAuth("continueWithGoogle"),
        googleNotConfiguredHint: tAuth("googleNotConfiguredHint"),
        orContinueWith: tAuth("orContinueWith"),
        noAccountPrompt: tAuth("noAccountPrompt"),
        registerLink: tNav("register"),
        invalidCredentialsError: tAuth("invalidCredentialsError"),
        emailNotVerifiedError: tAuth("emailNotVerifiedError"),
        accountLockedError: tAuth("accountLockedError"),
        rateLimitedError: tAuth("rateLimitedError"),
        turnstileRequiredError: tAuth("turnstileRequiredError"),
        oauthUnverifiedError: tAuth("oauthUnverifiedError"),
        turnstileDevNote: tAuth("turnstileDevNote"),
      }}
    />
  );
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <Suspense
        fallback={
          <div className="mx-auto max-w-md">
            <SkeletonCard />
          </div>
        }
      >
        <LoginContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
