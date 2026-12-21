import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/routing";
import { getSessionUser, REGISTERED_COOKIE_NAME } from "@/lib/auth/guards";
import type { HeroCarouselLabels } from "@/components/landing/hero-carousel";
import type { ShowcaseCardData } from "@/components/landing/home-advertising";
import type {
  GuestCtaProps,
  OverviewSectionItem,
  PortalSectionLabels,
} from "@/components/landing/portal-sections";
import { pickLocalized, type PublicPortalData } from "@/lib/content/public-data";

export async function getPortalUiLabels(
  locale: AppLocale,
  data: PublicPortalData,
  primaryAction: { label: string; href: string },
): Promise<{
  heroLabels: HeroCarouselLabels;
  sectionLabels: PortalSectionLabels;
}> {
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  const tContact = await getTranslations({ locale, namespace: "Contact" });
  const tBrand = await getTranslations({ locale, namespace: "Brand" });

  const businessName = pickLocalized(data.settings.businessName, locale) || tBrand("name");
  const tagline = pickLocalized(data.settings.tagline, locale) || tLanding("defaultTagline");

  const heroLabels: HeroCarouselLabels = {
    carouselLabel: tLanding("carouselLabel"),
    slidesLabel: tLanding("carouselSlidesLabel"),
    previousSlide: tLanding("previousSlide"),
    nextSlide: tLanding("nextSlide"),
    goToSlide: tLanding("goToSlide", { index: "{index}" }),
    slidePosition: tLanding("slidePosition", { index: "{index}", total: "{total}" }),
    badgeText: tLanding("heroBadge"),
    businessName,
    tagline,
    emptySubtitle: tLanding("bannerEmptySubtitle"),
    primaryActionLabel: primaryAction.label,
    primaryActionHref: primaryAction.href,
    secondaryActionLabel: tLanding("exploreServices"),
    secondaryActionHref: "/services",
  };

  const sectionLabels: PortalSectionLabels = {
    servicesTitle: tLanding("servicesTitle"),
    servicesSubtitle: tLanding("servicesSubtitle"),
    serviceEnquireCta: tLanding("serviceEnquireCta"),
    servicesEmptyTitle: tLanding("servicesEmptyTitle"),
    servicesEmptyDesc: tLanding("servicesEmptyDesc"),
    offersTitle: tLanding("offersTitle"),
    offersSubtitle: tLanding("offersSubtitle"),
    offersEmptyTitle: tLanding("offersEmptyTitle"),
    offersEmptyDesc: tLanding("offersEmptyDesc"),
    offerValidFrom: tLanding("offerValidFrom", { date: "{date}" }),
    offerValidUntil: tLanding("offerValidUntil", { date: "{date}" }),
    offerValidRange: tLanding("offerValidRange", { start: "{start}", end: "{end}" }),
    eventsTitle: tLanding("eventsTitle"),
    eventsSubtitle: tLanding("eventsSubtitle"),
    eventsEmptyTitle: tLanding("eventsEmptyTitle"),
    eventsEmptyDesc: tLanding("eventsEmptyDesc"),
    businessDetailsTitle: tLanding("businessDetailsTitle"),
    aboutHeading: tLanding("aboutHeading"),
    addressHeading: tLanding("addressHeading"),
    hoursHeading: tLanding("hoursHeading"),
    phoneHeading: tLanding("phoneHeading"),
    emailHeading: tLanding("emailHeading"),
    socialHeading: tLanding("socialHeading"),
    notConfigured: tLanding("notConfigured"),
    getDirections: tContact("getDirections"),
    whatsappCta: tContact("whatsappCta"),
    whatsappPrefill: tContact("whatsappPrefill"),
  };

  return { heroLabels, sectionLabels };
}

export async function getPortalOverviewItems(
  locale: AppLocale,
  data?: Pick<PublicPortalData, "offers" | "events">,
): Promise<OverviewSectionItem[]> {
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  const tContact = await getTranslations({ locale, namespace: "Contact" });
  const tCommon = await getTranslations({ locale, namespace: "Common" });

  const items: OverviewSectionItem[] = [
    {
      href: "/services",
      title: tLanding("servicesTitle"),
      subtitle: tLanding("servicesSubtitle"),
      ctaLabel: tCommon("learnMore"),
      icon: "services",
    },
  ];

  if (!data || data.offers.length > 0) {
    items.push({
      href: "/offers",
      title: tLanding("offersTitle"),
      subtitle: tLanding("offersSubtitle"),
      ctaLabel: tCommon("learnMore"),
      icon: "offers",
    });
  }

  if (!data || data.events.length > 0) {
    items.push({
      href: "/events",
      title: tLanding("eventsTitle"),
      subtitle: tLanding("eventsSubtitle"),
      ctaLabel: tCommon("learnMore"),
      icon: "events",
    });
  }

  items.push({
    href: "/contact",
    title: tContact("title"),
    subtitle: tContact("subtitle"),
    ctaLabel: tCommon("learnMore"),
    icon: "contact",
  });

  return items;
}

export async function getHomeAdvertisingProps(locale: AppLocale, data: PublicPortalData) {
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  const tNav = await getTranslations({ locale, namespace: "Nav" });
  const tCommon = await getTranslations({ locale, namespace: "Common" });

  const adminPhrases =
    data.settings.marqueeTexts[locale]?.length > 0
      ? data.settings.marqueeTexts[locale]
      : data.settings.marqueeTexts.en;

  const marqueePhrases = (adminPhrases ?? []).map((p) => p.trim()).filter(Boolean);

  const showcaseCards: ShowcaseCardData[] = [
    ...data.offers.slice(0, 2).map((o) => ({
      id: `offer-${o.id}`,
      imageUrl: o.imageUrl,
      title: pickLocalized(o.title, locale),
      description: pickLocalized(o.description, locale) || tLanding("offersSubtitle"),
      href: "/offers",
      badge: tNav("offers"),
    })),
    ...data.services.slice(0, 3).map((s) => ({
      id: `service-${s.id}`,
      imageUrl: s.imageUrl,
      title: pickLocalized(s.title, locale),
      description: pickLocalized(s.description, locale) || tLanding("servicesSubtitle"),
      href: `/services/${s.id}`,
      badge: tNav("services"),
    })),
    ...data.events.slice(0, 2).map((ev) => ({
      id: `event-${ev.id}`,
      imageUrl: ev.imageUrl,
      title: pickLocalized(ev.title, locale),
      description: pickLocalized(ev.description, locale) || tLanding("eventsSubtitle"),
      href: "/events",
      badge: tNav("events"),
    })),
  ].slice(0, 6);

  return {
    marqueePhrases,
    marqueeRegionLabel: tLanding("marqueeRegionLabel"),
    marqueePauseLabel: tLanding("marqueePause"),
    marqueePlayLabel: tLanding("marqueePlay"),
    showcaseTitle: tLanding("showcaseTitle"),
    showcaseSubtitle: tLanding("showcaseSubtitle"),
    learnMoreLabel: tCommon("learnMore"),
    showcaseCards,
  };
}

export async function getHowItWorksProps(locale: AppLocale) {
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  return {
    title: tLanding("howItWorksTitle"),
    steps: [
      { title: tLanding("step1Title"), description: tLanding("step1Desc") },
      { title: tLanding("step2Title"), description: tLanding("step2Desc") },
      { title: tLanding("step3Title"), description: tLanding("step3Desc") },
    ],
  };
}

export interface AuthCtaState {
  isAuthenticated: boolean;
  hasRegistered: boolean;
  heroPrimaryAction: { label: string; href: string };
  ctaBanner: GuestCtaProps;
}

export async function getAuthCtaState(locale: AppLocale): Promise<AuthCtaState> {
  const [user, cookieStore, tLanding, tNav] = await Promise.all([
    getSessionUser(),
    cookies(),
    getTranslations({ locale, namespace: "Landing" }),
    getTranslations({ locale, namespace: "Nav" }),
  ]);

  const isAuthenticated = Boolean(user);
  const hasRegistered = isAuthenticated || cookieStore.get(REGISTERED_COOKIE_NAME)?.value === "1";

  if (isAuthenticated) {
    return {
      isAuthenticated: true,
      hasRegistered: true,
      heroPrimaryAction: {
        label: tLanding("enquireWork"),
        href: "/services#request-work",
      },
      ctaBanner: {
        title: tLanding("authedPromptTitle"),
        subtitle: tLanding("authedPromptSubtitle"),
        primaryLabel: tLanding("enquireWork"),
        primaryHref: "/services#request-work",
        secondaryLabel: tNav("dashboard"),
        secondaryHref: "/dashboard",
      },
    };
  }

  if (hasRegistered) {
    return {
      isAuthenticated: false,
      hasRegistered: true,
      heroPrimaryAction: {
        label: tLanding("loginToChat"),
        href: "/login",
      },
      ctaBanner: {
        title: tLanding("registeredPromptTitle"),
        subtitle: tLanding("registeredPromptSubtitle"),
        primaryLabel: tLanding("loginToChat"),
        primaryHref: "/login",
        secondaryLabel: tNav("contact"),
        secondaryHref: "/contact",
      },
    };
  }

  return {
    isAuthenticated: false,
    hasRegistered: false,
    heroPrimaryAction: {
      label: tLanding("registerForChat"),
      href: "/register",
    },
    ctaBanner: {
      title: tLanding("guestPromptTitle"),
      subtitle: tLanding("guestPromptSubtitle"),
      primaryLabel: tLanding("registerForChat"),
      primaryHref: "/register",
      secondaryLabel: tNav("login"),
      secondaryHref: "/login",
    },
  };
}
