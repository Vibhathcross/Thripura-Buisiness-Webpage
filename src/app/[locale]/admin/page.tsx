import { Suspense } from "react";
import type { Metadata } from "next";
import { trusted } from "mongoose";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { requirePageAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import {
  BannerModel,
  ConversationModel,
  EventModel,
  OfferModel,
  ServiceModel,
  SiteSettingsModel,
} from "@/lib/db/models";
import {
  serializeBanner,
  serializeEvent,
  serializeOffer,
  serializeService,
} from "@/lib/admin/serializers";
import { getChatLabels } from "@/lib/chat/labels";
import { getCloudinaryConfig } from "@/lib/media/cloudinary";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";
import { AdminShell } from "@/components/admin/admin-shell";
import type { AdminLabels } from "@/components/admin/admin-types";
import { SkeletonCard } from "@/components/ui/skeleton";

const ALLOWED_TABS = new Set([
  "banners",
  "services",
  "offers",
  "events",
  "orders",
  "inbox",
  "emails",
  "settings",
  "users",
  "audit",
]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const tAdmin = await getTranslations({ locale, namespace: "Admin" });
  return {
    title: tAdmin("metaTitle"),
  };
}

async function AdminContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePageAdmin(locale);
  await connectDB();

  const [
    resolvedSearch,
    bannerDocs,
    serviceDocs,
    offerDocs,
    eventDocs,
    settingsDoc,
    unreadConvs,
    tAdmin,
    tDashboard,
    tCommon,
    chatLabels,
  ] = await Promise.all([
    searchParams,
    BannerModel.find({}).sort({ order: 1, createdAt: -1 }).limit(50).maxTimeMS(5000).lean(),
    ServiceModel.find({}).sort({ order: 1, createdAt: -1 }).limit(100).maxTimeMS(5000).lean(),
    OfferModel.find({}).sort({ order: 1, createdAt: -1 }).limit(100).maxTimeMS(5000).lean(),
    EventModel.find({})
      .sort({ eventDate: 1, order: 1, createdAt: -1 })
      .limit(100)
      .maxTimeMS(5000)
      .lean(),
    SiteSettingsModel.findOne({ key: { $eq: "default" } })
      .maxTimeMS(5000)
      .lean(),
    ConversationModel.find({ unreadForAdmin: trusted({ $gt: 0 }) })
      .select("unreadForAdmin")
      .maxTimeMS(5000)
      .lean(),
    getTranslations({ locale, namespace: "Admin" }),
    getTranslations({ locale, namespace: "Dashboard" }),
    getTranslations({ locale, namespace: "Common" }),
    getChatLabels(locale),
  ]);

  const initialTab =
    resolvedSearch.tab && ALLOWED_TABS.has(resolvedSearch.tab)
      ? (resolvedSearch.tab as
          | "banners"
          | "services"
          | "offers"
          | "events"
          | "orders"
          | "inbox"
          | "emails"
          | "settings"
          | "users"
          | "audit")
      : "banners";

  const initialUnreadCount = unreadConvs.reduce((sum, c) => sum + (c.unreadForAdmin ?? 0), 0);

  const initialData = {
    cloudinaryConfigured: getCloudinaryConfig().configured,
    banners: bannerDocs.map(serializeBanner),
    services: serviceDocs.map(serializeService),
    offers: offerDocs.map(serializeOffer),
    events: eventDocs.map(serializeEvent),
    settings: {
      businessName: {
        en: settingsDoc?.businessName?.en ?? "",
        ml: settingsDoc?.businessName?.ml ?? "",
      },
      tagline: {
        en: settingsDoc?.tagline?.en ?? "",
        ml: settingsDoc?.tagline?.ml ?? "",
      },
      about: {
        en: settingsDoc?.about?.en ?? "",
        ml: settingsDoc?.about?.ml ?? "",
      },
      address: {
        en: settingsDoc?.address?.en ?? "",
        ml: settingsDoc?.address?.ml ?? "",
      },
      hours: {
        en: settingsDoc?.hours?.en ?? "",
        ml: settingsDoc?.hours?.ml ?? "",
      },
      marqueeTexts: {
        en: Array.isArray(settingsDoc?.marqueeTexts?.en) ? settingsDoc.marqueeTexts.en : [],
        ml: Array.isArray(settingsDoc?.marqueeTexts?.ml) ? settingsDoc.marqueeTexts.ml : [],
      },
      phone: settingsDoc?.phone ?? "",
      email: settingsDoc?.email ?? "",
      socialLinks: {
        facebook: settingsDoc?.socialLinks?.facebook ?? "",
        instagram: settingsDoc?.socialLinks?.instagram ?? "",
        whatsapp: settingsDoc?.socialLinks?.whatsapp ?? "",
        youtube: settingsDoc?.socialLinks?.youtube ?? "",
      },
      mapLink: settingsDoc?.mapLink || BUSINESS_MAPS_DIRECTIONS_URL,
      mapEmbedUrl: settingsDoc?.mapEmbedUrl || BUSINESS_MAPS_EMBED_URL,
    },
  };

  const labels: AdminLabels = {
    pageTitle: tAdmin("pageTitle"),
    pageSubtitle: tAdmin("pageSubtitle"),
    viewPublicSite: tAdmin("viewPublicSite"),
    cloudinaryMissingTitle: tAdmin("cloudinaryMissingTitle"),
    cloudinaryMissingDesc: tAdmin("cloudinaryMissingDesc"),
    tabBanners: tAdmin("tabBanners"),
    tabServices: tAdmin("tabServices"),
    tabOffers: tAdmin("tabOffers"),
    tabEvents: tAdmin("tabEvents"),
    tabOrders: tAdmin("tabOrders"),
    tabInbox: tAdmin("tabInbox"),
    tabEmails: tAdmin("tabEmails"),
    tabSettings: tAdmin("tabSettings"),
    tabUsers: tAdmin("tabUsers"),
    tabAudit: tAdmin("tabAudit"),
    langTabEn: tAdmin("langTabEn"),
    langTabMl: tAdmin("langTabMl"),
    langTabsLabel: tAdmin("langTabsLabel"),
    malayalamMissing: tAdmin("malayalamMissing"),
    malayalamComplete: tAdmin("malayalamComplete"),
    addNew: tAdmin("addNew"),
    editItem: tAdmin("editItem"),
    deleteItem: tAdmin("deleteItem"),
    replaceImage: tAdmin("replaceImage"),
    uploadImage: tAdmin("uploadImage"),
    uploadingImage: tAdmin("uploadingImage"),
    imageHelp: tAdmin("imageHelp"),
    imageRequiredError: tAdmin("imageRequiredError"),
    uploadFormatError: tAdmin("uploadFormatError"),
    uploadSizeError: tAdmin("uploadSizeError"),
    uploadSuccess: tAdmin("uploadSuccess"),
    uploadFailed: tAdmin("uploadFailed"),
    altTextLabel: tAdmin("altTextLabel"),
    titleLabel: tAdmin("titleLabel"),
    descriptionLabel: tAdmin("descriptionLabel"),
    venueLabel: tAdmin("venueLabel"),
    orderLabel: tAdmin("orderLabel"),
    activeLabel: tAdmin("activeLabel"),
    inactiveBadge: tAdmin("inactiveBadge"),
    activeBadge: tAdmin("activeBadge"),
    startDateLabel: tAdmin("startDateLabel"),
    endDateLabel: tAdmin("endDateLabel"),
    eventDateLabel: tAdmin("eventDateLabel"),
    saveChanges: tAdmin("saveChanges"),
    createItem: tAdmin("createItem"),
    saving: tAdmin("saving"),
    savedToast: tAdmin("savedToast"),
    deletedToast: tAdmin("deletedToast"),
    reorderedToast: tAdmin("reorderedToast"),
    deleteConfirmTitle: tAdmin("deleteConfirmTitle"),
    deleteConfirmDesc: tAdmin("deleteConfirmDesc"),
    moveUp: tAdmin("moveUp"),
    moveDown: tAdmin("moveDown"),
    dragHint: tAdmin("dragHint"),
    bannerTitleLabel: tAdmin("bannerTitleLabel"),
    bannerSubtitleLabel: tAdmin("bannerSubtitleLabel"),
    bannerCtaLabel: tAdmin("bannerCtaLabel"),
    bannerCtaLinkLabel: tAdmin("bannerCtaLinkLabel"),
    marqueeTextsLabel: tAdmin("marqueeTextsLabel"),
    marqueeTextsHelp: tAdmin("marqueeTextsHelp"),
    noItemsYet: tAdmin("noItemsYet"),
    noItemsDesc: tAdmin("noItemsDesc"),
    businessNameLabel: tAdmin("businessNameLabel"),
    taglineLabel: tAdmin("taglineLabel"),
    aboutLabel: tAdmin("aboutLabel"),
    addressLabel: tAdmin("addressLabel"),
    hoursLabel: tAdmin("hoursLabel"),
    phoneLabel: tAdmin("phoneLabel"),
    emailLabel: tAdmin("emailLabel"),
    whatsappLabel: tAdmin("whatsappLabel"),
    facebookLabel: tAdmin("facebookLabel"),
    instagramLabel: tAdmin("instagramLabel"),
    youtubeLabel: tAdmin("youtubeLabel"),
    mapLinkLabel: tAdmin("mapLinkLabel"),
    mapEmbedLabel: tAdmin("mapEmbedLabel"),
    saveSettings: tAdmin("saveSettings"),
    usersSearchLabel: tAdmin("usersSearchLabel"),
    usersSearchPlaceholder: tAdmin("usersSearchPlaceholder"),
    searchButton: tAdmin("searchButton"),
    clearButton: tAdmin("clearButton"),
    colName: tAdmin("colName"),
    colEmail: tAdmin("colEmail"),
    colLanguage: tAdmin("colLanguage"),
    colRole: tAdmin("colRole"),
    colJoined: tAdmin("colJoined"),
    colWhen: tAdmin("colWhen"),
    colActor: tAdmin("colActor"),
    colAction: tAdmin("colAction"),
    colTarget: tAdmin("colTarget"),
    colIp: tAdmin("colIp"),
    prevPage: tAdmin("prevPage"),
    nextPage: tAdmin("nextPage"),
    pageIndicator: tAdmin("pageIndicator", { page: "{page}", total: "{total}" }),
    noUsersFound: tAdmin("noUsersFound"),
    noAuditLogs: tAdmin("noAuditLogs"),
    emailBroadcastTitle: tAdmin("emailBroadcastTitle"),
    emailBroadcastSubtitle: tAdmin("emailBroadcastSubtitle"),
    emailAudienceLabel: tAdmin("emailAudienceLabel"),
    emailAudienceVerified: tAdmin("emailAudienceVerified", { count: "{count}" }),
    emailAudienceAll: tAdmin("emailAudienceAll", { count: "{count}" }),
    emailIncludeAdminLabel: tAdmin("emailIncludeAdminLabel"),
    emailQuickFillLabel: tAdmin("emailQuickFillLabel"),
    emailQuickFillPlaceholder: tAdmin("emailQuickFillPlaceholder"),
    emailSubjectLabel: tAdmin("emailSubjectLabel"),
    emailSubjectPlaceholder: tAdmin("emailSubjectPlaceholder"),
    emailMessageLabel: tAdmin("emailMessageLabel"),
    emailMessagePlaceholder: tAdmin("emailMessagePlaceholder"),
    emailCtaLabelLabel: tAdmin("emailCtaLabelLabel"),
    emailCtaLabelPlaceholder: tAdmin("emailCtaLabelPlaceholder"),
    emailCtaUrlLabel: tAdmin("emailCtaUrlLabel"),
    emailSendButton: tAdmin("emailSendButton"),
    emailSendingButton: tAdmin("emailSendingButton"),
    emailConfirmTitle: tAdmin("emailConfirmTitle"),
    emailConfirmDesc: tAdmin("emailConfirmDesc", { subject: "{subject}", count: "{count}" }),
    emailConfirmSend: tAdmin("emailConfirmSend"),
    emailSentResult: tAdmin("emailSentResult", {
      sent: "{sent}",
      failed: "{failed}",
      total: "{total}",
    }),
    emailHistoryTitle: tAdmin("emailHistoryTitle"),
    emailHistoryEmpty: tAdmin("emailHistoryEmpty"),
    ordersTitle: tAdmin("ordersTitle"),
    ordersEmpty: tAdmin("ordersEmpty"),
    ordersSearchPlaceholder: tAdmin("ordersSearchPlaceholder"),
    ordersAllStatuses: tAdmin("ordersAllStatuses"),
    ordersAllPayments: tAdmin("ordersAllPayments"),
    ordersViewFlat: tAdmin("ordersViewFlat"),
    ordersViewGrouped: tAdmin("ordersViewGrouped"),
    customerWorksCount: tAdmin("customerWorksCount", { count: "{count}" }),
    orderStatusLabel: tAdmin("orderStatusLabel"),
    paymentStatusLabel: tDashboard("paymentStatusLabel"),
    orderQuotedAmountLabel: tAdmin("orderQuotedAmountLabel"),
    orderPaymentNoteLabel: tAdmin("orderPaymentNoteLabel"),
    orderPaymentNotePlaceholder: tAdmin("orderPaymentNotePlaceholder"),
    orderAdminNoteLabel: tAdmin("orderAdminNoteLabel"),
    orderAdminNotePlaceholder: tAdmin("orderAdminNotePlaceholder"),
    orderRecordVoiceReply: tAdmin("orderRecordVoiceReply"),
    orderStopVoiceReply: tAdmin("orderStopVoiceReply"),
    orderRemoveVoiceReply: tAdmin("orderRemoveVoiceReply"),
    orderUpdateButton: tAdmin("orderUpdateButton"),
    orderQuickConfirm: tAdmin("orderQuickConfirm"),
    orderFromServiceBadge: tAdmin("orderFromServiceBadge"),
    orderStatusUpdated: tAdmin("orderStatusUpdated"),
    orderDeleteConfirm: tAdmin("orderDeleteConfirm"),
    orderStatusMap: {
      submitted: tDashboard("status_submitted"),
      confirmed: tDashboard("status_confirmed"),
      reviewing: tDashboard("status_reviewing"),
      in_progress: tDashboard("status_in_progress"),
      ready: tDashboard("status_ready"),
      completed: tDashboard("status_completed"),
      cancelled: tDashboard("status_cancelled"),
    },
    paymentStatusMap: {
      unpaid: tDashboard("payment_unpaid"),
      partial: tDashboard("payment_partial"),
      paid: tDashboard("payment_paid"),
    },
    cancel: tCommon("cancel"),
    close: tCommon("close"),
  };

  return (
    <AdminShell
      locale={locale}
      initialTab={initialTab}
      initialUnreadCount={initialUnreadCount}
      initialData={initialData}
      labels={labels}
      chatLabels={chatLabels}
    />
  );
}

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <AdminContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
