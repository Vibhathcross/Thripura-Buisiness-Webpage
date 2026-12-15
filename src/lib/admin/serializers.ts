import type { IBanner, IEvent, IOffer, IService } from "@/lib/db/models";

export interface AdminBannerDto {
  id: string;
  imageUrl: string;
  cloudinaryPublicId: string;
  title: { en: string; ml: string };
  subtitle: { en: string; ml: string };
  ctaLabel: { en: string; ml: string };
  ctaLink: string;
  alt: { en: string; ml: string };
  order: number;
  active: boolean;
}

export interface AdminServiceDto {
  id: string;
  title: { en: string; ml: string };
  description: { en: string; ml: string };
  imageUrl: string;
  cloudinaryPublicId: string;
  order: number;
  active: boolean;
}

export interface AdminOfferDto {
  id: string;
  title: { en: string; ml: string };
  description: { en: string; ml: string };
  imageUrl: string;
  cloudinaryPublicId: string;
  startDate: string | null;
  endDate: string | null;
  order: number;
  active: boolean;
}

export interface AdminEventDto {
  id: string;
  title: { en: string; ml: string };
  description: { en: string; ml: string };
  venue: { en: string; ml: string };
  eventDate: string | null;
  imageUrl: string;
  cloudinaryPublicId: string;
  order: number;
  active: boolean;
}

export function serializeBanner(doc: IBanner): AdminBannerDto {
  return {
    id: doc._id.toString(),
    imageUrl: doc.imageUrl,
    cloudinaryPublicId: doc.cloudinaryPublicId,
    title: { en: doc.title?.en ?? "", ml: doc.title?.ml ?? "" },
    subtitle: { en: doc.subtitle?.en ?? "", ml: doc.subtitle?.ml ?? "" },
    ctaLabel: { en: doc.ctaLabel?.en ?? "", ml: doc.ctaLabel?.ml ?? "" },
    ctaLink: doc.ctaLink ?? "",
    alt: { en: doc.alt?.en ?? "", ml: doc.alt?.ml ?? "" },
    order: doc.order ?? 0,
    active: Boolean(doc.active),
  };
}

export function serializeService(doc: IService): AdminServiceDto {
  return {
    id: doc._id.toString(),
    title: { en: doc.title?.en ?? "", ml: doc.title?.ml ?? "" },
    description: { en: doc.description?.en ?? "", ml: doc.description?.ml ?? "" },
    imageUrl: doc.imageUrl,
    cloudinaryPublicId: doc.cloudinaryPublicId,
    order: doc.order ?? 0,
    active: Boolean(doc.active),
  };
}

export function serializeOffer(doc: IOffer): AdminOfferDto {
  return {
    id: doc._id.toString(),
    title: { en: doc.title?.en ?? "", ml: doc.title?.ml ?? "" },
    description: { en: doc.description?.en ?? "", ml: doc.description?.ml ?? "" },
    imageUrl: doc.imageUrl,
    cloudinaryPublicId: doc.cloudinaryPublicId,
    startDate: doc.startDate ? new Date(doc.startDate).toISOString().slice(0, 10) : null,
    endDate: doc.endDate ? new Date(doc.endDate).toISOString().slice(0, 10) : null,
    order: doc.order ?? 0,
    active: Boolean(doc.active),
  };
}

export function serializeEvent(doc: IEvent): AdminEventDto {
  return {
    id: doc._id.toString(),
    title: { en: doc.title?.en ?? "", ml: doc.title?.ml ?? "" },
    description: { en: doc.description?.en ?? "", ml: doc.description?.ml ?? "" },
    venue: { en: doc.venue?.en ?? "", ml: doc.venue?.ml ?? "" },
    eventDate: doc.eventDate ? new Date(doc.eventDate).toISOString().slice(0, 10) : null,
    imageUrl: doc.imageUrl,
    cloudinaryPublicId: doc.cloudinaryPublicId,
    order: doc.order ?? 0,
    active: Boolean(doc.active),
  };
}
