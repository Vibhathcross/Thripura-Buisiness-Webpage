import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const tAuth = await getTranslations({ locale, namespace: "Auth" });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <ForgotPasswordForm
        locale={locale}
        labels={{
          title: tAuth("forgotTitle"),
          subtitle: tAuth("forgotSubtitle"),
          email: tAuth("email"),
          emailPlaceholder: tAuth("emailPlaceholder"),
          sendResetButton: tAuth("sendResetButton"),
          forgotSuccess: tAuth("forgotSuccess"),
          backToLogin: tAuth("backToLogin"),
          turnstileDevNote: tAuth("turnstileDevNote"),
        }}
      />
    </div>
  );
}
