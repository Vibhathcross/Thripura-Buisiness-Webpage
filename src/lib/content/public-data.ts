import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/mongoose";
import {
  BannerModel,
  EventModel,
  OfferModel,
  ServiceModel,
  SiteSettingsModel,
  type BilingualText,
} from "@/lib/db/models";
import type { AppLocale } from "@/i18n/routing";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";
import { sanitizeExternalUrl } from "@/lib/security/urls";

export interface PublicSiteSettings {
  businessName: BilingualText;
  tagline: BilingualText;
  about: BilingualText;
  address: BilingualText;
  hours: BilingualText;
  marqueeTexts: {
    en: string[];
    ml: string[];
  };
  phone: string;
  email: string;
  socialLinks: {
    facebook: string;
    instagram: string;
    whatsapp: string;
    youtube: string;
  };
  mapLink: string;
  mapEmbedUrl: string;
}

export interface PublicBanner {
  id: string;
  imageUrl: string;
  title: BilingualText;
  subtitle: BilingualText;
  ctaLabel: BilingualText;
  ctaLink: string;
  alt: BilingualText;
  order: number;
}

export interface PublicService {
  id: string;
  title: BilingualText;
  description: BilingualText;
  imageUrl: string;
  order: number;
}

export interface PublicOffer {
  id: string;
  title: BilingualText;
  description: BilingualText;
  imageUrl: string;
  startDate: string | null;
  endDate: string | null;
  order: number;
}

export interface PublicEvent {
  id: string;
  title: BilingualText;
  description: BilingualText;
  venue: BilingualText;
  eventDate: string | null;
  imageUrl: string;
  order: number;
}

export interface PublicPortalData {
  settings: PublicSiteSettings;
  banners: PublicBanner[];
  services: PublicService[];
  offers: PublicOffer[];
  events: PublicEvent[];
}

export const PUBLIC_CONTENT_CACHE_TAG = "public-content";

const EMPTY_BILINGUAL: BilingualText = { en: "", ml: "" };

function serializeBilingual(val: BilingualText | undefined | null): BilingualText {
  return {
    en: val?.en?.trim() ?? "",
    ml: val?.ml?.trim() ?? "",
  };
}

/**
 * Returns the localized value for the current locale, falling back to English.
 */
export function pickLocalized(text: BilingualText | undefined | null, locale: AppLocale): string {
  if (!text) return "";
  const preferred = text[locale]?.trim();
  if (preferred) return preferred;
  return text.en?.trim() ?? "";
}

/**
 * Fetches all public portal data from MongoDB with Next.js 16 ISR/tag caching.
 */
export async function getPublicPortalData(): Promise<PublicPortalData> {
  "use cache";
  cacheTag(PUBLIC_CONTENT_CACHE_TAG);
  cacheLife("minutes");

  const defaultSettings: PublicSiteSettings = {
    businessName: { ...EMPTY_BILINGUAL },
    tagline: { ...EMPTY_BILINGUAL },
    about: { ...EMPTY_BILINGUAL },
    address: { ...EMPTY_BILINGUAL },
    hours: { ...EMPTY_BILINGUAL },
    marqueeTexts: { en: [], ml: [] },
    phone: "",
    email: "",
    socialLinks: {
      facebook: "",
      instagram: "",
      whatsapp: "",
      youtube: "",
    },
    mapLink: BUSINESS_MAPS_DIRECTIONS_URL,
    mapEmbedUrl: BUSINESS_MAPS_EMBED_URL,
  };

  if (!process.env.MONGODB_URI) {
    return {
      settings: defaultSettings,
      banners: [],
      services: [],
      offers: [],
      events: [],
    };
  }

  try {
    await connectDB();
  } catch {
    cacheLife({ revalidate: 5, expire: 60 });
    return {
      settings: defaultSettings,
      banners: [],
      services: [],
      offers: [],
      events: [],
    };
  }

  const [settingsDoc, bannerDocs, serviceDocs, offerDocs, eventDocs] = await Promise.all([
    SiteSettingsModel.findOne({ key: { $eq: "default" } })
      .maxTimeMS(5000)
      .lean(),
    BannerModel.find({ active: { $eq: true } })
      .sort({ order: 1, createdAt: -1 })
      .limit(20)
      .maxTimeMS(5000)
      .lean(),
    ServiceModel.find({ active: { $eq: true } })
      .sort({ order: 1, createdAt: -1 })
      .limit(50)
      .maxTimeMS(5000)
      .lean(),
    OfferModel.find({ active: { $eq: true } })
      .sort({ order: 1, createdAt: -1 })
      .limit(50)
      .maxTimeMS(5000)
      .lean(),
    EventModel.find({ active: { $eq: true } })
      .sort({ eventDate: 1, order: 1, createdAt: -1 })
      .limit(50)
      .maxTimeMS(5000)
      .lean(),
  ]);

  const settings: PublicSiteSettings = settingsDoc
    ? {
        businessName: serializeBilingual(settingsDoc.businessName),
        tagline: serializeBilingual(settingsDoc.tagline),
        about: serializeBilingual(settingsDoc.about),
        address: serializeBilingual(settingsDoc.address),
        hours: serializeBilingual(settingsDoc.hours),
        marqueeTexts: {
          en: Array.isArray(settingsDoc.marqueeTexts?.en) ? settingsDoc.marqueeTexts.en : [],
          ml: Array.isArray(settingsDoc.marqueeTexts?.ml) ? settingsDoc.marqueeTexts.ml : [],
        },
        phone: settingsDoc.phone?.trim() ?? "",
        email: settingsDoc.email?.trim() ?? "",
        socialLinks: {
          facebook: sanitizeExternalUrl(settingsDoc.socialLinks?.facebook) ?? "",
          instagram: sanitizeExternalUrl(settingsDoc.socialLinks?.instagram) ?? "",
          whatsapp: settingsDoc.socialLinks?.whatsapp?.trim() ?? "",
          youtube: sanitizeExternalUrl(settingsDoc.socialLinks?.youtube) ?? "",
        },
        mapLink: sanitizeExternalUrl(settingsDoc.mapLink) ?? BUSINESS_MAPS_DIRECTIONS_URL,
        mapEmbedUrl: sanitizeExternalUrl(settingsDoc.mapEmbedUrl) ?? BUSINESS_MAPS_EMBED_URL,
      }
    : defaultSettings;

  const banners: PublicBanner[] = bannerDocs
    .filter((b) => sanitizeExternalUrl(b.imageUrl) !== null)
    .map((b) => ({
      id: b._id.toString(),
      imageUrl: b.imageUrl,
      title: serializeBilingual(b.title),
      subtitle: serializeBilingual(b.subtitle),
      ctaLabel: serializeBilingual(b.ctaLabel),
      ctaLink: b.ctaLink?.trim() ?? "",
      alt: serializeBilingual(b.alt),
      order: b.order ?? 0,
    }));

  const services: PublicService[] = serviceDocs
    .filter((s) => sanitizeExternalUrl(s.imageUrl) !== null)
    .map((s) => ({
      id: s._id.toString(),
      title: serializeBilingual(s.title),
      description: serializeBilingual(s.description),
      imageUrl: s.imageUrl,
      order: s.order ?? 0,
    }));

  const now = new Date();
  const offers: PublicOffer[] = offerDocs
    .filter((o) => {
      if (sanitizeExternalUrl(o.imageUrl) === null) return false;
      if (o.endDate && new Date(o.endDate).getTime() < now.setHours(0, 0, 0, 0)) {
        return false;
      }
      return true;
    })
    .map((o) => ({
      id: o._id.toString(),
      title: serializeBilingual(o.title),
      description: serializeBilingual(o.description),
      imageUrl: o.imageUrl,
      startDate: o.startDate ? new Date(o.startDate).toISOString() : null,
      endDate: o.endDate ? new Date(o.endDate).toISOString() : null,
      order: o.order ?? 0,
    }));

  const events: PublicEvent[] = eventDocs
    .filter((e) => sanitizeExternalUrl(e.imageUrl) !== null)
    .map((e) => ({
      id: e._id.toString(),
      title: serializeBilingual(e.title),
      description: serializeBilingual(e.description),
      venue: serializeBilingual(e.venue),
      eventDate: e.eventDate ? new Date(e.eventDate).toISOString() : null,
      imageUrl: e.imageUrl,
      order: e.order ?? 0,
    }));

  return {
    settings,
    banners,
    services,
    offers,
    events,
  };
}
