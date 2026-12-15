import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { getPublicPortalData } from "@/lib/content/public-data";
import { getAuthCtaState, getPortalUiLabels } from "@/lib/content/portal-labels";
import { GuestCtaBanner, ServicesGrid } from "@/components/landing/portal-sections";
import { SkeletonCard } from "@/components/ui/skeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  return {
    title: tLanding("servicesTitle"),
    description: tLanding("servicesSubtitle"),
  };
}

async function ServicesContent({ locale }: { locale: AppLocale }) {
  await connection();
  const [data, ctaState] = await Promise.all([getPublicPortalData(), getAuthCtaState(locale)]);
  const { sectionLabels } = await getPortalUiLabels(locale, data, ctaState.heroPrimaryAction);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 sm:py-14 space-y-12">
      <ServicesGrid
        services={data.services}
        locale={locale}
        labels={sectionLabels}
        headingTag="h1"
      />
      <GuestCtaBanner cta={ctaState.ctaBanner} />
    </div>
  );
}

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <ServicesContent locale={locale} />
    </Suspense>
  );
}
