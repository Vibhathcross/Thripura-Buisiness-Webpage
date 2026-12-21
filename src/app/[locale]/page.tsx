import { Suspense } from "react";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { getPublicPortalData } from "@/lib/content/public-data";
import {
  getAuthCtaState,
  getHomeAdvertisingProps,
  getHowItWorksProps,
  getPortalOverviewItems,
  getPortalUiLabels,
} from "@/lib/content/portal-labels";
import { HeroCarousel } from "@/components/landing/hero-carousel";
import { HomeAdvertisingGallery, PromotionalMarquee } from "@/components/landing/home-advertising";
import { PortalOverviewCards } from "@/components/landing/portal-sections";
import { SkeletonCard } from "@/components/ui/skeleton";

async function LandingContent({ locale }: { locale: AppLocale }) {
  await connection();
  const [data, ctaState] = await Promise.all([getPublicPortalData(), getAuthCtaState(locale)]);

  const [{ heroLabels }, overviewItems, advertising, howItWorks] = await Promise.all([
    getPortalUiLabels(locale, data, ctaState.heroPrimaryAction),
    getPortalOverviewItems(locale, data),
    getHomeAdvertisingProps(locale, data),
    getHowItWorksProps(locale),
  ]);

  return (
    <div>
      <HeroCarousel banners={data.banners} locale={locale} labels={heroLabels} />
      <PromotionalMarquee
        phrases={advertising.marqueePhrases}
        regionLabel={advertising.marqueeRegionLabel}
        pauseLabel={advertising.marqueePauseLabel}
        playLabel={advertising.marqueePlayLabel}
      />
      <HomeAdvertisingGallery
        title={advertising.showcaseTitle}
        subtitle={advertising.showcaseSubtitle}
        cards={advertising.showcaseCards}
        learnMoreLabel={advertising.learnMoreLabel}
      />
      <PortalOverviewCards
        items={overviewItems}
        guestCta={ctaState.ctaBanner}
        howItWorks={howItWorks}
      />
    </div>
  );
}

function LandingFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <SkeletonCard />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense fallback={<LandingFallback />}>
      <LandingContent locale={locale} />
    </Suspense>
  );
}
