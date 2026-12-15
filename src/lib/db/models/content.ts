import { Schema, model, models, type Model, type Types } from "mongoose";
import { bilingualRequiredSchema, bilingualTextSchema, type BilingualText } from "./shared";

export interface IBanner {
  _id: Types.ObjectId;
  imageUrl: string;
  cloudinaryPublicId: string;
  title: BilingualText;
  subtitle: BilingualText;
  ctaLabel: BilingualText;
  ctaLink: string;
  alt: BilingualText;
  order: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bannerSchema = new Schema<IBanner>(
  {
    imageUrl: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    title: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    subtitle: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    ctaLabel: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    ctaLink: { type: String, trim: true, default: "" },
    alt: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    order: { type: Number, required: true, default: 0 },
    active: { type: Boolean, required: true, default: true },
  },
  {
    timestamps: true,
    strict: true,
    collection: "banners",
  },
);

bannerSchema.index({ order: 1 });
bannerSchema.index({ active: 1, order: 1 });

export const BannerModel: Model<IBanner> =
  (models.Banner as Model<IBanner> | undefined) ?? model<IBanner>("Banner", bannerSchema);

export interface IService {
  _id: Types.ObjectId;
  title: BilingualText;
  description: BilingualText;
  imageUrl: string;
  cloudinaryPublicId: string;
  order: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<IService>(
  {
    title: { type: bilingualRequiredSchema, required: true },
    description: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    imageUrl: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    order: { type: Number, required: true, default: 0 },
    active: { type: Boolean, required: true, default: true },
  },
  {
    timestamps: true,
    strict: true,
    collection: "services",
  },
);

serviceSchema.index({ active: 1, order: 1, createdAt: -1 });

export const ServiceModel: Model<IService> =
  (models.Service as Model<IService> | undefined) ?? model<IService>("Service", serviceSchema);

export interface IOffer {
  _id: Types.ObjectId;
  title: BilingualText;
  description: BilingualText;
  imageUrl: string;
  cloudinaryPublicId: string;
  startDate?: Date | null;
  endDate?: Date | null;
  active: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const offerSchema = new Schema<IOffer>(
  {
    title: { type: bilingualRequiredSchema, required: true },
    description: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    imageUrl: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    active: { type: Boolean, required: true, default: true },
    order: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    strict: true,
    collection: "offers",
  },
);

offerSchema.index({ active: 1, startDate: 1, endDate: 1, order: 1 });

export const OfferModel: Model<IOffer> =
  (models.Offer as Model<IOffer> | undefined) ?? model<IOffer>("Offer", offerSchema);

export interface IEvent {
  _id: Types.ObjectId;
  title: BilingualText;
  description: BilingualText;
  venue: BilingualText;
  eventDate?: Date | null;
  imageUrl: string;
  cloudinaryPublicId: string;
  active: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    title: { type: bilingualRequiredSchema, required: true },
    description: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    venue: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    eventDate: { type: Date, default: null },
    imageUrl: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    active: { type: Boolean, required: true, default: true },
    order: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    strict: true,
    collection: "events",
  },
);

eventSchema.index({ active: 1, eventDate: 1, order: 1 });

export const EventModel: Model<IEvent> =
  (models.Event as Model<IEvent> | undefined) ?? model<IEvent>("Event", eventSchema);
