import { Schema, model, models, type Model, type Types } from "mongoose";
import { bilingualTextSchema, type BilingualText } from "./shared";

export interface ISocialLinks {
  facebook?: string;
  instagram?: string;
  whatsapp?: string;
  youtube?: string;
}

export interface IBilingualStringList {
  en: string[];
  ml: string[];
}

export interface ISiteSettings {
  _id: Types.ObjectId;
  key: string;
  businessName: BilingualText;
  tagline: BilingualText;
  about: BilingualText;
  address: BilingualText;
  hours: BilingualText;
  marqueeTexts: IBilingualStringList;
  phone: string;
  email: string;
  socialLinks: ISocialLinks;
  mapLink: string;
  mapEmbedUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

const bilingualListSchema = new Schema<IBilingualStringList>(
  {
    en: { type: [String], default: () => [] },
    ml: { type: [String], default: () => [] },
  },
  { _id: false, strict: true },
);

const socialLinksSchema = new Schema<ISocialLinks>(
  {
    facebook: { type: String, trim: true, default: "" },
    instagram: { type: String, trim: true, default: "" },
    whatsapp: { type: String, trim: true, default: "" },
    youtube: { type: String, trim: true, default: "" },
  },
  { _id: false, strict: true },
);

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "default",
    },
    businessName: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    tagline: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    about: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    address: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    hours: { type: bilingualTextSchema, default: () => ({ en: "", ml: "" }) },
    marqueeTexts: { type: bilingualListSchema, default: () => ({ en: [], ml: [] }) },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
    mapLink: { type: String, trim: true, default: "" },
    mapEmbedUrl: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
    strict: true,
    collection: "site_settings",
  },
);

export const SiteSettingsModel: Model<ISiteSettings> =
  (models.SiteSettings as Model<ISiteSettings> | undefined) ??
  model<ISiteSettings>("SiteSettings", siteSettingsSchema);
