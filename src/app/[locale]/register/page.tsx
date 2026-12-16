import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const tAuth = await getTranslations({ locale, namespace: "Auth" });
  const tNav = await getTranslations({ locale, namespace: "Nav" });
  const initialGoogleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );
  const initialTurnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <RegisterForm
        locale={locale}
        initialGoogleEnabled={initialGoogleEnabled}
        initialTurnstileSiteKey={initialTurnstileSiteKey}
        labels={{
          title: tAuth("registerTitle"),
          subtitle: tAuth("registerSubtitle"),
          fullName: tAuth("fullName"),
          fullNamePlaceholder: tAuth("fullNamePlaceholder"),
          email: tAuth("email"),
          emailPlaceholder: tAuth("emailPlaceholder"),
          password: tAuth("password"),
          confirmPassword: tAuth("confirmPassword"),
          showPassword: tAuth("showPassword"),
          hidePassword: tAuth("hidePassword"),
          createAccountButton: tAuth("createAccountButton"),
          continueWithGoogle: tAuth("continueWithGoogle"),
          googleNotConfiguredHint: tAuth("googleNotConfiguredHint"),
          orContinueWith: tAuth("orContinueWith"),
          haveAccountPrompt: tAuth("haveAccountPrompt"),
          loginLink: tNav("login"),
          registerSuccess: tAuth("registerSuccess"),
          passwordsMismatchError: tAuth("passwordsMismatchError"),
          weakPasswordError: tAuth("weakPasswordError"),
          turnstileDevNote: tAuth("turnstileDevNote"),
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
    </div>
  );
}
