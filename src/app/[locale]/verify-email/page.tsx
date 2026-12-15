import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";
import { SkeletonCard } from "@/components/ui/skeleton";

async function VerifyEmailContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ token?: string }>;
}) {
  const tAuth = await getTranslations({ locale, namespace: "Auth" });
  const resolved = await searchParams;

  return (
    <VerifyEmailClient
      token={resolved.token ?? ""}
      labels={{
        title: tAuth("verifyTitle"),
        checking: tAuth("verifyChecking"),
        success: tAuth("verifySuccess"),
        error: tAuth("verifyError"),
        backToLogin: tAuth("backToLogin"),
      }}
    />
  );
}

export default async function VerifyEmailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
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
        <VerifyEmailContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
