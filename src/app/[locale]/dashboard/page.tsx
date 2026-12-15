import { Suspense } from "react";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { requirePageAuth } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel, WorkOrderModel } from "@/lib/db/models";
import { serializeWorkOrder } from "@/lib/work-orders/schemas";
import { pickRandomGreeting } from "@/lib/greetings";
import { getPublicPortalData } from "@/lib/content/public-data";
import {
  getHomeAdvertisingProps,
  getPortalOverviewItems,
  getPortalUiLabels,
} from "@/lib/content/portal-labels";
import { HeroCarousel } from "@/components/landing/hero-carousel";
import { HomeAdvertisingGallery, PromotionalMarquee } from "@/components/landing/home-advertising";
import { PortalOverviewCards } from "@/components/landing/portal-sections";
import { EnquireCta } from "@/components/dashboard/enquire-cta";
import { ProfileWorkHistory } from "@/components/dashboard/profile-work-history";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { buttonClassName } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const tDashboard = await getTranslations({ locale, namespace: "Dashboard" });
  return {
    title: tDashboard("metaTitle"),
  };
}

async function DashboardContent({ locale }: { locale: AppLocale }) {
  const user = await requirePageAuth(locale);
  await connectDB();

  const [data, tDashboard, tNav, tAdmin, userRecord, workOrderDocs] = await Promise.all([
    getPublicPortalData(),
    getTranslations({ locale, namespace: "Dashboard" }),
    getTranslations({ locale, namespace: "Nav" }),
    getTranslations({ locale, namespace: "Admin" }),
    UserModel.findById(user.id).select("createdAt preferredLanguage").maxTimeMS(5000).lean(),
    WorkOrderModel.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .maxTimeMS(5000)
      .lean(),
  ]);

  const greeting = pickRandomGreeting(locale, user.name);
  const initialOrders = workOrderDocs.map((o) => serializeWorkOrder(o));
  const memberSinceIso = userRecord?.createdAt
    ? new Date(userRecord.createdAt).toISOString()
    : null;

  const [{ heroLabels }, overviewItems, advertising] = await Promise.all([
    getPortalUiLabels(locale, data, {
      label: tDashboard("enquireCta"),
      href: "/services",
    }),
    getPortalOverviewItems(locale),
    getHomeAdvertisingProps(locale, data),
  ]);

  return (
    <div>
      <section className="border-b border-border bg-surface-subtle">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 sm:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <h1
                className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
                data-testid="dashboard-greeting"
              >
                {greeting}
              </h1>
              <p className="text-sm text-foreground-secondary sm:text-base max-w-2xl">
                {tDashboard("enquireSubtitle")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <EnquireCta
                ctaLabel={tDashboard("enquireCta")}
                isAdmin={user.role === "admin"}
                adminInboxLabel={tAdmin("tabInbox")}
              />
              {user.role === "admin" ? (
                <Link href="/admin" className={buttonClassName({ variant: "outline", size: "lg" })}>
                  <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                  <span>{tNav("admin")}</span>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <ProfileWorkHistory
        locale={locale}
        userName={user.name}
        preferredLanguage={userRecord?.preferredLanguage ?? user.preferredLanguage}
        memberSinceIso={memberSinceIso}
        initialOrders={initialOrders}
        labels={{
          profileTitle: tDashboard("profileTitle"),
          profileLanguage: tDashboard("profileLanguage"),
          profileMemberSince: tDashboard("profileMemberSince"),
          historyTitle: tDashboard("historyTitle"),
          historyRefresh: tDashboard("historyRefresh"),
          historyEmptyTitle: tDashboard("historyEmptyTitle"),
          historyEmptyDesc: tDashboard("historyEmptyDesc"),
          bookServiceCta: tDashboard("bookServiceCta"),
          colService: tDashboard("colService"),
          colWorkNote: tDashboard("colWorkNote"),
          colCopies: tDashboard("colCopies"),
          colDueDate: tDashboard("colDueDate"),
          colSpecs: tDashboard("colSpecs"),
          colStatus: tDashboard("colStatus"),
          colSubmitted: tDashboard("colSubmitted"),
          adminNoteLabel: tDashboard("adminNoteLabel"),
          paymentStatusLabel: tDashboard("paymentStatusLabel"),
          quotedAmountLabel: tDashboard("quotedAmountLabel"),
          paymentNoteLabel: tDashboard("paymentNoteLabel"),
          statusMap: {
            submitted: tDashboard("status_submitted"),
            confirmed: tDashboard("status_confirmed"),
            reviewing: tDashboard("status_reviewing"),
            in_progress: tDashboard("status_in_progress"),
            ready: tDashboard("status_ready"),
            completed: tDashboard("status_completed"),
            cancelled: tDashboard("status_cancelled"),
          },
          paymentMap: {
            unpaid: tDashboard("payment_unpaid"),
            partial: tDashboard("payment_partial"),
            paid: tDashboard("payment_paid"),
          },
        }}
      />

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
      <PortalOverviewCards items={overviewItems} />
    </div>
  );
}

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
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
      <DashboardContent locale={locale} />
    </Suspense>
  );
}
