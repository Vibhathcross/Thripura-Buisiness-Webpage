import {
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Tag,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import {
  pickLocalized,
  type PublicEvent,
  type PublicOffer,
  type PublicPortalData,
  type PublicService,
} from "@/lib/content/public-data";
import { buildMailtoHref, buildTelHref, buildWhatsappUrl } from "@/lib/security/urls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClassName } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export interface PortalSectionLabels {
  servicesTitle: string;
  servicesSubtitle: string;
  serviceEnquireCta?: string;
  servicesEmptyTitle: string;
  servicesEmptyDesc: string;
  offersTitle: string;
  offersSubtitle: string;
  offersEmptyTitle: string;
  offersEmptyDesc: string;
  offerValidFrom: string;
  offerValidUntil: string;
  offerValidRange: string;
  eventsTitle: string;
  eventsSubtitle: string;
  eventsEmptyTitle: string;
  eventsEmptyDesc: string;
  businessDetailsTitle: string;
  aboutHeading: string;
  addressHeading: string;
  hoursHeading: string;
  phoneHeading: string;
  emailHeading: string;
  socialHeading: string;
  notConfigured: string;
  getDirections: string;
  whatsappCta: string;
  whatsappPrefill: string;
}

function formatDate(iso: string | null, locale: AppLocale): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function OfferValidityBadge({
  offer,
  locale,
  labels,
}: {
  offer: PublicOffer;
  locale: AppLocale;
  labels: PortalSectionLabels;
}) {
  const start = formatDate(offer.startDate, locale);
  const end = formatDate(offer.endDate, locale);
  if (!start && !end) return null;

  let text = "";
  if (start && end) {
    text = labels.offerValidRange.replace("{start}", start).replace("{end}", end);
  } else if (start) {
    text = labels.offerValidFrom.replace("{date}", start);
  } else if (end) {
    text = labels.offerValidUntil.replace("{date}", end);
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
      <Tag className="size-3" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

export function ServicesGrid({
  services,
  locale,
  labels,
  headingTag = "h2",
}: {
  services: PublicService[];
  locale: AppLocale;
  labels: PortalSectionLabels;
  headingTag?: "h1" | "h2";
}) {
  const Heading = headingTag;
  return (
    <section id="services" className="space-y-6">
      <div className="space-y-1.5">
        <Heading className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {labels.servicesTitle}
        </Heading>
        <p className="text-sm text-foreground-secondary sm:text-base">{labels.servicesSubtitle}</p>
      </div>

      {services.length === 0 ? (
        <EmptyState
          title={labels.servicesEmptyTitle}
          description={labels.servicesEmptyDesc}
          icon={<Sparkles className="size-5" aria-hidden="true" />}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const title = pickLocalized(service.title, locale);
            const desc = pickLocalized(service.description, locale);
            return (
              <Link
                key={service.id}
                href={`/services/${service.id}`}
                className="group block focus:outline-none"
              >
                <Card className="overflow-hidden h-full flex flex-col p-0 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary/40 group-focus-visible:ring-2 group-focus-visible:ring-accent">
                  <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={service.imageUrl}
                      alt={title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <CardHeader className="flex-1 justify-between space-y-2 p-5 sm:p-6">
                    <div className="space-y-1.5">
                      <CardTitle className="group-hover:text-primary transition-colors">
                        {title}
                      </CardTitle>
                      {desc ? <CardDescription>{desc}</CardDescription> : null}
                    </div>
                    <span className="inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-primary">
                      <span>{labels.serviceEnquireCta || "Give Work / Enquire"}</span>
                      <ArrowRight
                        className="size-3.5 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function OffersGrid({
  offers,
  locale,
  labels,
  headingTag = "h2",
}: {
  offers: PublicOffer[];
  locale: AppLocale;
  labels: PortalSectionLabels;
  headingTag?: "h1" | "h2";
}) {
  const Heading = headingTag;
  return (
    <section id="offers" className="space-y-6">
      <div className="space-y-1.5">
        <Heading className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {labels.offersTitle}
        </Heading>
        <p className="text-sm text-foreground-secondary sm:text-base">{labels.offersSubtitle}</p>
      </div>

      {offers.length === 0 ? (
        <EmptyState
          title={labels.offersEmptyTitle}
          description={labels.offersEmptyDesc}
          icon={<Tag className="size-5" aria-hidden="true" />}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => {
            const title = pickLocalized(offer.title, locale);
            const desc = pickLocalized(offer.description, locale);
            return (
              <Card key={offer.id} className="overflow-hidden flex flex-col p-0">
                <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={offer.imageUrl}
                    alt={title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <CardHeader className="flex-1 space-y-2.5 p-5 sm:p-6">
                  <div>
                    <OfferValidityBadge offer={offer} locale={locale} labels={labels} />
                  </div>
                  <CardTitle>{title}</CardTitle>
                  {desc ? <CardDescription>{desc}</CardDescription> : null}
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function EventsGrid({
  events,
  locale,
  labels,
  headingTag = "h2",
}: {
  events: PublicEvent[];
  locale: AppLocale;
  labels: PortalSectionLabels;
  headingTag?: "h1" | "h2";
}) {
  const Heading = headingTag;
  return (
    <section id="events" className="space-y-6">
      <div className="space-y-1.5">
        <Heading className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {labels.eventsTitle}
        </Heading>
        <p className="text-sm text-foreground-secondary sm:text-base">{labels.eventsSubtitle}</p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title={labels.eventsEmptyTitle}
          description={labels.eventsEmptyDesc}
          icon={<Calendar className="size-5" aria-hidden="true" />}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((eventItem) => {
            const title = pickLocalized(eventItem.title, locale);
            const desc = pickLocalized(eventItem.description, locale);
            const venue = pickLocalized(eventItem.venue, locale);
            const dateLabel = formatDate(eventItem.eventDate, locale);
            return (
              <Card key={eventItem.id} className="overflow-hidden flex flex-col p-0">
                <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={eventItem.imageUrl}
                    alt={title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <CardHeader className="flex-1 space-y-2.5 p-5 sm:p-6">
                  {(dateLabel || venue) && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-foreground-muted">
                      {dateLabel ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5 text-accent" aria-hidden="true" />
                          <span>{dateLabel}</span>
                        </span>
                      ) : null}
                      {venue ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                          <span>{venue}</span>
                        </span>
                      ) : null}
                    </div>
                  )}
                  <CardTitle>{title}</CardTitle>
                  {desc ? <CardDescription>{desc}</CardDescription> : null}
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function BusinessDetailsSection({
  data,
  locale,
  labels,
}: {
  data: PublicPortalData;
  locale: AppLocale;
  labels: PortalSectionLabels;
}) {
  const { settings } = data;
  const about = pickLocalized(settings.about, locale) || labels.notConfigured;
  const address = pickLocalized(settings.address, locale) || labels.notConfigured;
  const hours = pickLocalized(settings.hours, locale) || labels.notConfigured;
  const telHref = buildTelHref(settings.phone);
  const mailHref = buildMailtoHref(settings.email);
  const whatsappHref = buildWhatsappUrl(
    settings.socialLinks.whatsapp || settings.phone,
    labels.whatsappPrefill,
  );

  const socials = [
    { label: "Facebook", url: settings.socialLinks.facebook },
    { label: "Instagram", url: settings.socialLinks.instagram },
    { label: "YouTube", url: settings.socialLinks.youtube },
  ].filter((s) => Boolean(s.url));

  return (
    <section id="business-details" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {labels.businessDetailsTitle}
        </h2>
        <div className="flex flex-wrap gap-2">
          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName({ variant: "secondary", size: "sm" })}
            >
              <MessageCircle className="size-4 text-success" aria-hidden="true" />
              <span>{labels.whatsappCta}</span>
            </a>
          ) : null}
          <a
            href={settings.mapLink}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClassName({ variant: "accent", size: "sm" })}
          >
            <MapPin className="size-4" aria-hidden="true" />
            <span>{labels.getDirections}</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5 sm:p-7 space-y-5 text-sm">
            <div className="space-y-1">
              <h3 className="font-semibold text-foreground">{labels.aboutHeading}</h3>
              <p className="text-foreground-secondary leading-relaxed">{about}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-border">
              <div className="space-y-1">
                <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                  <MapPin className="size-4 text-accent" aria-hidden="true" />
                  <span>{labels.addressHeading}</span>
                </h3>
                <p className="text-foreground-secondary">{address}</p>
              </div>

              <div className="space-y-1">
                <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="size-4 text-primary" aria-hidden="true" />
                  <span>{labels.hoursHeading}</span>
                </h3>
                <p className="text-foreground-secondary">{hours}</p>
              </div>

              <div className="space-y-1">
                <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Phone className="size-4 text-primary" aria-hidden="true" />
                  <span>{labels.phoneHeading}</span>
                </h3>
                {telHref ? (
                  <a href={telHref} className="text-primary font-medium hover:underline">
                    {settings.phone}
                  </a>
                ) : (
                  <p className="text-foreground-muted">{labels.notConfigured}</p>
                )}
              </div>

              <div className="space-y-1">
                <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Mail className="size-4 text-primary" aria-hidden="true" />
                  <span>{labels.emailHeading}</span>
                </h3>
                {mailHref ? (
                  <a href={mailHref} className="text-primary font-medium hover:underline break-all">
                    {settings.email}
                  </a>
                ) : (
                  <p className="text-foreground-muted">{labels.notConfigured}</p>
                )}
              </div>
            </div>

            {socials.length > 0 ? (
              <div className="pt-2 border-t border-border space-y-2">
                <h3 className="font-semibold text-foreground">{labels.socialHeading}</h3>
                <div className="flex flex-wrap gap-2">
                  {socials.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClassName({ variant: "outline", size: "sm" })}
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <div className="h-full min-h-72 w-full bg-surface-muted">
            <iframe
              title="Thripura Offsets Google Map"
              src={settings.mapEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full min-h-72 w-full border-0"
            />
          </div>
        </Card>
      </div>
    </section>
  );
}

export interface GuestCtaProps {
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
}

export function GuestCtaBanner({ cta }: { cta: GuestCtaProps }) {
  return (
    <section className="rounded-2xl border border-border bg-gradient-to-r from-[#0f2942] to-[#163a5f] p-6 sm:p-10 text-white shadow-md">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl space-y-2">
          <h2 className="text-xl font-bold sm:text-2xl">{cta.title}</h2>
          <p className="text-sm text-slate-200 sm:text-base">{cta.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href={cta.primaryHref}
            className={buttonClassName({ variant: "accent", size: "lg" })}
          >
            {cta.primaryLabel}
          </Link>
          <Link
            href={cta.secondaryHref}
            className={buttonClassName({
              variant: "outline",
              size: "lg",
              className: "border-white/30 text-white hover:bg-white/10",
            })}
          >
            {cta.secondaryLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

export interface OverviewSectionItem {
  href: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  icon: "services" | "offers" | "events" | "contact";
}

export interface HowItWorksStep {
  title: string;
  description: string;
}

export interface HowItWorksProps {
  title: string;
  steps: HowItWorksStep[];
}

export function PortalOverviewCards({
  items,
  guestCta,
  howItWorks,
}: {
  items: OverviewSectionItem[];
  guestCta?: GuestCtaProps;
  howItWorks?: HowItWorksProps;
}) {
  const iconMap = {
    services: Sparkles,
    offers: Tag,
    events: Calendar,
    contact: MessageCircle,
  } as const;

  const gridColsClass =
    items.length <= 2
      ? "grid gap-6 sm:grid-cols-2"
      : items.length === 3
        ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        : "grid gap-6 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 space-y-12">
      {howItWorks && howItWorks.steps.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {howItWorks.title}
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {howItWorks.steps.map((step) => (
              <div
                key={step.title}
                className="rounded-xl border border-border bg-surface p-5 shadow-xs space-y-1.5"
              >
                <h3 className="text-sm font-semibold text-foreground sm:text-base">{step.title}</h3>
                <p className="text-sm text-foreground-secondary leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className={gridColsClass}>
        {items.map((item) => {
          const Icon = iconMap[item.icon];
          return (
            <Card key={item.href} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="inline-flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>{item.subtitle}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href={item.href}
                  className={buttonClassName({
                    variant: "outline",
                    size: "sm",
                    className: "w-full justify-between",
                  })}
                >
                  <span>{item.ctaLabel}</span>
                  <ArrowRight className="size-4 opacity-75" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {guestCta ? <GuestCtaBanner cta={guestCta} /> : null}
    </div>
  );
}
