import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { SkeletonCard } from "@/components/ui/skeleton";

async function ResetPasswordContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ token?: string }>;
}) {
  const tAuth = await getTranslations({ locale, namespace: "Auth" });
  const resolved = await searchParams;

  return (
    <ResetPasswordForm
      token={resolved.token ?? ""}
      labels={{
        title: tAuth("resetTitle"),
        subtitle: tAuth("resetSubtitle"),
        newPassword: tAuth("newPassword"),
        confirmPassword: tAuth("confirmPassword"),
        showPassword: tAuth("showPassword"),
        hidePassword: tAuth("hidePassword"),
        resetPasswordButton: tAuth("resetPasswordButton"),
        resetSuccess: tAuth("resetSuccess"),
        backToLogin: tAuth("backToLogin"),
        passwordsMismatchError: tAuth("passwordsMismatchError"),
        weakPasswordError: tAuth("weakPasswordError"),
        strength: {
          strengthLabel: tAuth("strengthLabel"),
          weak: tAuth("strengthWeak"),
          fair: tAuth("strengthFair"),
          good: tAuth("strengthGood"),
          strong: tAuth("strengthStrong"),
          ruleMinLength: tAuth("ruleMinLength"),
          ruleUpperLower: tAuth("ruleUpperLower"),
          ruleNumber: tAuth("ruleNumber"),
          ruleSymbol: tAuth("ruleSymbol"),
          ruleNotCommon: tAuth("ruleNotCommon"),
        },
      }}
    />
  );
}

export default async function ResetPasswordPage({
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
        <ResetPasswordContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
