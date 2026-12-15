import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { isValidObjectId } from "@/lib/admin/schemas";
import { connectDB } from "@/lib/db/mongoose";
import { ServiceModel } from "@/lib/db/models";
import { getPublicPortalData, pickLocalized } from "@/lib/content/public-data";
import { getAuthCtaState } from "@/lib/content/portal-labels";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/skeleton";
import { ServiceWorkOrderForm } from "@/components/services/service-work-order";

async function loadActiveService(id: string) {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const doc = await ServiceModel.findOne({ _id: id, active: { $eq: true } })
    .maxTimeMS(5000)
    .lean();
  if (!doc || !sanitizeExternalUrl(doc.imageUrl)) return null;
  return doc;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const data = await getPublicPortalData();
  const service = data.services.find((s) => s.id === id);
  if (!service) return {};
  const title = pickLocalized(service.title, locale);
  return {
    title,
    description: pickLocalized(service.description, locale) || title,
  };
}

async function ServiceDetailContent({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  await connection();
  const { locale: rawLocale, id } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  setRequestLocale(locale);

  const [service, ctaState, tOrder] = await Promise.all([
    loadActiveService(id),
    getAuthCtaState(locale),
    getTranslations({ locale, namespace: "ServiceOrder" }),
  ]);

  if (!service) {
    notFound();
  }

  const title = pickLocalized(service.title, locale);
  const description = pickLocalized(service.description, locale);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 sm:py-14 space-y-8">
      <div>
        <Link
          href="/services"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{tOrder("backToServices")}</span>
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-5 overflow-hidden p-0">
          <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={service.imageUrl} alt={title} className="h-full w-full object-cover" />
          </div>
          <CardHeader className="p-5 sm:p-6 space-y-2.5">
            <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
              {tOrder("badge")}
            </span>
            <CardTitle className="text-xl sm:text-2xl">{title}</CardTitle>
            {description ? (
              <CardDescription className="text-sm leading-relaxed whitespace-pre-line">
                {description}
              </CardDescription>
            ) : null}
          </CardHeader>
        </Card>

        <div className="lg:col-span-7">
          <ServiceWorkOrderForm
            serviceId={service._id.toString()}
            serviceTitle={title}
            locale={locale}
            isAuthenticated={ctaState.isAuthenticated}
            hasRegistered={ctaState.hasRegistered}
            labels={{
              formTitle: tOrder("formTitle"),
              formSubtitle: tOrder("formSubtitle"),
              noteLabel: tOrder("noteLabel"),
              notePlaceholder: tOrder("notePlaceholder"),
              mobileLabel: tOrder("mobileLabel"),
              mobilePlaceholder: tOrder("mobilePlaceholder"),
              mobileRequiredError: tOrder("mobileRequiredError"),
              copiesLabel: tOrder("copiesLabel"),
              copiesPlaceholder: tOrder("copiesPlaceholder"),
              dueDateLabel: tOrder("dueDateLabel"),
              paperSpecsLabel: tOrder("paperSpecsLabel"),
              paperSpecsPlaceholder: tOrder("paperSpecsPlaceholder"),
              voiceSectionLabel: tOrder("voiceSectionLabel"),
              voiceSectionHelp: tOrder("voiceSectionHelp"),
              startRecording: tOrder("startRecording"),
              stopRecording: tOrder("stopRecording"),
              recordingLive: tOrder("recordingLive", { duration: "{duration}" }),
              reRecord: tOrder("reRecord"),
              removeRecording: tOrder("removeRecording"),
              micUnsupported: tOrder("micUnsupported"),
              micDenied: tOrder("micDenied"),
              attachLabel: tOrder("attachLabel"),
              submitButton: tOrder("submitButton"),
              submittingButton: tOrder("submittingButton"),
              needInputError: tOrder("needInputError"),
              sentTitle: tOrder("sentTitle"),
              sentDesc: tOrder("sentDesc"),
              viewDashboardButton: tOrder("viewDashboardButton"),
              openChatButton: tOrder("openChatButton"),
              sendAnotherButton: tOrder("sendAnotherButton"),
              authNotice: tOrder("authNotice"),
              signInToOrder: tOrder("signInToOrder"),
              registerToOrder: tOrder("registerToOrder"),
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function ServiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <ServiceDetailContent params={params} />
    </Suspense>
  );
}
