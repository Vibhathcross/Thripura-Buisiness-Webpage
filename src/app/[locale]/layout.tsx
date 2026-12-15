import { Suspense } from "react";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Malayalam } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { type HeaderLabels } from "@/components/layout/header";
import { HeaderAuthWrapper } from "@/components/layout/header-auth-wrapper";
import { ChatWidgetWrapper } from "@/components/chat/chat-widget-wrapper";
import { Footer } from "@/components/layout/footer";
import { ToastProvider } from "@/components/ui/toast";
import "../globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const notoSansMalayalam = Noto_Sans_Malayalam({
  variable: "--font-malayalam",
  subsets: ["malayalam", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale: AppLocale = hasLocale(routing.locales, locale) ? locale : "en";
  const t = await getTranslations({ locale: resolvedLocale, namespace: "Metadata" });
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: t("title"),
      template: `%s | ${resolvedLocale === "ml" ? "ത്രിപുര ഓഫ്‌സെറ്റ്സ്" : "Thripura Offsets"}`,
    },
    description: t("description"),
    alternates: {
      canonical: `/${resolvedLocale}`,
      languages: {
        en: "/en",
        ml: "/ml",
        "x-default": "/en",
      },
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      siteName: resolvedLocale === "ml" ? "ത്രിപുര ഓഫ്‌സെറ്റ്സ്" : "Thripura Offsets",
      locale: resolvedLocale === "ml" ? "ml_IN" : "en_US",
      type: "website",
      images: [
        {
          url: "/images/showcase-offset.jpg",
          width: 1200,
          height: 675,
          alt: resolvedLocale === "ml" ? "ത്രിപുര ഓഫ്‌സെറ്റ്സ്" : "Thripura Offsets",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: ["/images/showcase-offset.jpg"],
    },
  };
}

const FOUC_THEME_SCRIPT = `try{var s=localStorage.getItem("thripura-color-scheme");if(s==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content","dark");}}catch(e){}`;

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();
  const tBrand = await getTranslations({ locale, namespace: "Brand" });
  const tNav = await getTranslations({ locale, namespace: "Nav" });
  const tTheme = await getTranslations({ locale, namespace: "Theme" });
  const tFooter = await getTranslations({ locale, namespace: "Footer" });
  const tCommon = await getTranslations({ locale, namespace: "Common" });

  const headerLabels: HeaderLabels = {
    brandName: tBrand("name"),
    menu: tNav("menu"),
    home: tNav("home"),
    services: tNav("services"),
    offers: tNav("offers"),
    events: tNav("events"),
    contact: tNav("contact"),
    login: tNav("login"),
    register: tNav("register"),
    dashboard: tNav("dashboard"),
    admin: tNav("admin"),
    logout: tNav("logout"),
    switchLanguage: tNav("switchLanguage"),
    switchToDark: tTheme("switchToDark"),
    switchToLight: tTheme("switchToLight"),
  };

  const currentYear = 2026;

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${notoSansMalayalam.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col overflow-x-clip bg-background text-foreground">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ToastProvider closeLabel={tCommon("close")}>
            <Suspense
              fallback={
                <header
                  aria-hidden="true"
                  className="sticky top-0 z-40 h-16 border-b border-border bg-(--bg-header) backdrop-blur-md"
                />
              }
            >
              <HeaderAuthWrapper locale={locale} labels={headerLabels} />
            </Suspense>
            <main className="flex-1 min-w-0">{children}</main>
            <Footer
              labels={{
                brandName: tBrand("name"),
                description: tFooter("description"),
                quickLinks: tFooter("quickLinks"),
                home: tNav("home"),
                services: tNav("services"),
                offers: tNav("offers"),
                events: tNav("events"),
                contact: tNav("contact"),
                location: tFooter("location"),
                getDirections: tFooter("getDirections"),
                copyright: tFooter("copyright", { year: currentYear }),
              }}
            />
            <Suspense fallback={null}>
              <ChatWidgetWrapper locale={locale} />
            </Suspense>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
