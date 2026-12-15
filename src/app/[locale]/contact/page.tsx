import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Phone,
} from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { getPublicPortalData, pickLocalized } from "@/lib/content/public-data";
import { getAuthCtaState } from "@/lib/content/portal-labels";
import {
  buildMailtoHref,
  buildTelHref,
  buildWhatsappUrl,
  sanitizeExternalUrl,
} from "@/lib/security/urls";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClassName } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const tContact = await getTranslations({ locale, namespace: "Contact" });
  return {
    title: tContact("metaTitle"),
    description: tContact("metaDescription"),
  };
}

async function ContactContent({ locale }: { locale: AppLocale }) {
  await connection();
  const [data, ctaState] = await Promise.all([getPublicPortalData(), getAuthCtaState(locale)]);
  const tContact = await getTranslations({ locale, namespace: "Contact" });
  const tLanding = await getTranslations({ locale, namespace: "Landing" });
  const tBrand = await getTranslations({ locale, namespace: "Brand" });

  const businessName = pickLocalized(data.settings.businessName, locale) || tBrand("name");
  const about = pickLocalized(data.settings.about, locale);
  const address = pickLocalized(data.settings.address, locale);
  const hours = pickLocalized(data.settings.hours, locale);

  const phone = data.settings.phone.trim();
  const whatsappRaw = data.settings.socialLinks.whatsapp.trim() || phone;
  const email = data.settings.email.trim();
  const whatsappUrl = buildWhatsappUrl(whatsappRaw, tContact("whatsappPrefill"));
  const telHref = buildTelHref(phone);
  const mailtoHref = buildMailtoHref(email);
  const directionsUrl = sanitizeExternalUrl(data.settings.mapLink) ?? BUSINESS_MAPS_DIRECTIONS_URL;
  const mapEmbedUrl = sanitizeExternalUrl(data.settings.mapEmbedUrl) ?? BUSINESS_MAPS_EMBED_URL;

  const socialItems = [
    { label: "Instagram", href: sanitizeExternalUrl(data.settings.socialLinks.instagram) },
    { label: "Facebook", href: sanitizeExternalUrl(data.settings.socialLinks.facebook) },
    { label: "YouTube", href: sanitizeExternalUrl(data.settings.socialLinks.youtube) },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href));

  return (
    <div>
      <section className="border-b border-border bg-gradient-to-br from-[#0f2942] via-[#163a5f] to-[#0b1f33] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
              {tContact("badge")}
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{tContact("title")}</h1>
            <p className="text-base text-slate-200 sm:text-lg leading-relaxed">
              {tContact("subtitle")}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 sm:py-14 space-y-10">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="flex flex-col justify-between border-emerald-500/30 bg-emerald-500/5">
            <CardHeader>
              <div className="mb-2 inline-flex size-10 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <MessageCircle className="size-5" aria-hidden="true" />
              </div>
              <CardTitle>{tContact("whatsappTitle")}</CardTitle>
              <CardDescription>{tContact("whatsappDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {whatsappRaw ? (
                <p className="text-sm font-semibold text-foreground">{whatsappRaw}</p>
              ) : (
                <p className="text-sm text-foreground-muted">{tContact("whatsappNotSet")}</p>
              )}
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({
                    variant: "primary",
                    size: "md",
                    className: "w-full bg-emerald-600 hover:bg-emerald-700 text-white",
                  })}
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  <span>{tContact("whatsappCta")}</span>
                  <ExternalLink className="size-3.5 opacity-80" aria-hidden="true" />
                </a>
              ) : null}
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 inline-flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Phone className="size-5" aria-hidden="true" />
              </div>
              <CardTitle>{tContact("phoneTitle")}</CardTitle>
              <CardDescription>{tContact("phoneDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {phone ? (
                <p className="text-sm font-semibold text-foreground">{phone}</p>
              ) : (
                <p className="text-sm text-foreground-muted">{tContact("phoneNotSet")}</p>
              )}
              {telHref ? (
                <a
                  href={telHref}
                  className={buttonClassName({
                    variant: "outline",
                    size: "md",
                    className: "w-full",
                  })}
                >
                  <Phone className="size-4 text-primary" aria-hidden="true" />
                  <span>{tContact("phoneCta")}</span>
                </a>
              ) : null}
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 inline-flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Mail className="size-5" aria-hidden="true" />
              </div>
              <CardTitle>{tContact("emailTitle")}</CardTitle>
              <CardDescription>{tContact("emailDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {email ? (
                <p className="text-sm font-semibold text-foreground break-all">{email}</p>
              ) : (
                <p className="text-sm text-foreground-muted">{tContact("emailNotSet")}</p>
              )}
              {mailtoHref ? (
                <a
                  href={mailtoHref}
                  className={buttonClassName({
                    variant: "outline",
                    size: "md",
                    className: "w-full",
                  })}
                >
                  <Mail className="size-4 text-accent" aria-hidden="true" />
                  <span>{tContact("emailCta")}</span>
                </a>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 flex flex-col justify-between">
            <CardHeader>
              <CardTitle>{tContact("visitTitle")}</CardTitle>
              <CardDescription>{businessName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              {about ? (
                <div className="space-y-1 border-b border-border pb-4">
                  <div className="font-semibold text-foreground">{tLanding("aboutHeading")}</div>
                  <p className="text-foreground-secondary leading-relaxed whitespace-pre-line">
                    {about}
                  </p>
                </div>
              ) : null}
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-foreground">{tContact("addressLabel")}</div>
                  <p className="text-foreground-secondary whitespace-pre-line">
                    {address || tLanding("notConfigured")}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-foreground">{tContact("hoursLabel")}</div>
                  <p className="text-foreground-secondary whitespace-pre-line">
                    {hours || tLanding("notConfigured")}
                  </p>
                </div>
              </div>

              {socialItems.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="font-semibold text-foreground">{tLanding("socialHeading")}</div>
                  <div className="flex flex-wrap gap-2">
                    {socialItems.map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClassName({ variant: "outline", size: "sm" })}
                      >
                        <span>{item.label}</span>
                        <ExternalLink className="size-3.5 opacity-75" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="pt-2">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({
                    variant: "primary",
                    size: "md",
                    className: "w-full",
                  })}
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  <span>{tContact("getDirections")}</span>
                  <ExternalLink className="size-3.5 opacity-80" aria-hidden="true" />
                </a>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden p-0 lg:col-span-7">
            <iframe
              title={`${businessName} — Google Map`}
              src={mapEmbedUrl}
              className="h-80 w-full border-0 lg:h-full lg:min-h-88"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </Card>
        </div>

        <section className="rounded-2xl border border-border bg-surface-subtle p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground sm:text-xl">
              {tContact("directChatTitle")}
            </h2>
            <p className="text-sm text-foreground-secondary max-w-2xl">
              {tContact("directChatDesc")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link href="/dashboard" className={buttonClassName({ variant: "accent", size: "md" })}>
              <MessageSquarePlus className="size-4" aria-hidden="true" />
              <span>{tContact("enquireCta")}</span>
            </Link>
            {!ctaState.isAuthenticated ? (
              <Link
                href={ctaState.hasRegistered ? "/login" : "/register"}
                className={buttonClassName({ variant: "outline", size: "md" })}
              >
                <span>
                  {ctaState.hasRegistered
                    ? ctaState.heroPrimaryAction.label
                    : tContact("registerCta")}
                </span>
              </Link>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <ContactContent locale={locale} />
    </Suspense>
  );
}
