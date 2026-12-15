import { z } from "zod";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import {
  EMAIL_ADDRESS_REGEX,
  hasUnsafeControlChars,
  isSafeRelativeOrHttpsUrl,
  isValidCalendarYearDate,
  isValidCloudinaryPublicId,
  validatePhoneNumber,
  validateWhatsappInput,
} from "@/lib/validation/rules";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

export function isValidObjectId(id: string): boolean {
  return OBJECT_ID_REGEX.test(id);
}

const singleLineOptional = (max: number, label = "Field") =>
  z
    .string()
    .trim()
    .max(max)
    .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
      message: `${label} contains unsupported control characters`,
    });

const multiLineOptional = (max: number, label = "Field") =>
  z
    .string()
    .trim()
    .max(max)
    .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: true }), {
      message: `${label} contains unsupported control characters`,
    });

const cloudinaryIdSchema = z
  .string()
  .trim()
  .min(1, "Media asset ID is required")
  .max(300)
  .refine((val) => isValidCloudinaryPublicId(val), {
    message: "Invalid media asset identifier",
  });

const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((val) => val === "" || sanitizeExternalUrl(val) !== null, {
    message: "URL must use https://",
  })
  .default("");

const requiredImageUrlSchema = z
  .string()
  .trim()
  .min(1, "Image URL is required")
  .max(600)
  .refine(
    (val) =>
      !hasUnsafeControlChars(val, { allowNewlines: false }) && sanitizeExternalUrl(val) !== null,
    {
      message: "Image URL must use https://",
    },
  );

export const bilingualOptionalSchema = z
  .object({
    en: multiLineOptional(2000, "English text").default(""),
    ml: multiLineOptional(2000, "Malayalam text").default(""),
  })
  .strict();

export const bilingualTitleRequiredSchema = z
  .object({
    en: singleLineOptional(180, "English title").min(1, "English title is required"),
    ml: singleLineOptional(180, "Malayalam title").default(""),
  })
  .strict();

const optionalActionLinkSchema = z
  .string()
  .trim()
  .max(400)
  .refine((val) => isSafeRelativeOrHttpsUrl(val), {
    message: "Link must be a relative path (/...) or https:// URL",
  })
  .default("");

export const bannerCreateSchema = z
  .object({
    imageUrl: requiredImageUrlSchema,
    cloudinaryPublicId: cloudinaryIdSchema,
    title: bilingualOptionalSchema.default({ en: "", ml: "" }),
    subtitle: bilingualOptionalSchema.default({ en: "", ml: "" }),
    ctaLabel: bilingualOptionalSchema.default({ en: "", ml: "" }),
    ctaLink: optionalActionLinkSchema,
    alt: bilingualOptionalSchema.default({ en: "", ml: "" }),
    active: z.boolean().default(true),
  })
  .strict();

export const bannerUpdateSchema = z
  .object({
    imageUrl: requiredImageUrlSchema.optional(),
    cloudinaryPublicId: cloudinaryIdSchema.optional(),
    title: bilingualOptionalSchema.optional(),
    subtitle: bilingualOptionalSchema.optional(),
    ctaLabel: bilingualOptionalSchema.optional(),
    ctaLink: optionalActionLinkSchema.optional(),
    alt: bilingualOptionalSchema.optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const bannerReorderSchema = z
  .object({
    orderedIds: z.array(z.string().regex(OBJECT_ID_REGEX, "Invalid banner ID")).min(1).max(50),
  })
  .strict();

export const serviceCreateSchema = z
  .object({
    title: bilingualTitleRequiredSchema,
    description: bilingualOptionalSchema.default({ en: "", ml: "" }),
    imageUrl: requiredImageUrlSchema,
    cloudinaryPublicId: cloudinaryIdSchema,
    order: z.number().int().min(0).max(10000).default(0),
    active: z.boolean().default(true),
  })
  .strict();

export const serviceUpdateSchema = serviceCreateSchema.partial().strict();

const optionalIsoDateSchema = z
  .string()
  .trim()
  .max(64)
  .nullable()
  .optional()
  .refine((val) => isValidCalendarYearDate(val, { minYear: 1900, maxYear: 2100 }), {
    message: "Invalid date format (year 1900–2100)",
  });

export const offerCreateSchema = z
  .object({
    title: bilingualTitleRequiredSchema,
    description: bilingualOptionalSchema.default({ en: "", ml: "" }),
    imageUrl: requiredImageUrlSchema,
    cloudinaryPublicId: cloudinaryIdSchema,
    startDate: optionalIsoDateSchema,
    endDate: optionalIsoDateSchema,
    order: z.number().int().min(0).max(10000).default(0),
    active: z.boolean().default(true),
  })
  .strict()
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return Date.parse(data.endDate) >= Date.parse(data.startDate);
      }
      return true;
    },
    { message: "End date must be on or after start date" },
  );

export const offerUpdateSchema = z
  .object({
    title: bilingualTitleRequiredSchema.optional(),
    description: bilingualOptionalSchema.optional(),
    imageUrl: requiredImageUrlSchema.optional(),
    cloudinaryPublicId: cloudinaryIdSchema.optional(),
    startDate: optionalIsoDateSchema,
    endDate: optionalIsoDateSchema,
    order: z.number().int().min(0).max(10000).optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return Date.parse(data.endDate) >= Date.parse(data.startDate);
      }
      return true;
    },
    { message: "End date must be on or after start date" },
  );

export const eventCreateSchema = z
  .object({
    title: bilingualTitleRequiredSchema,
    description: bilingualOptionalSchema.default({ en: "", ml: "" }),
    venue: bilingualOptionalSchema.default({ en: "", ml: "" }),
    eventDate: optionalIsoDateSchema,
    imageUrl: requiredImageUrlSchema,
    cloudinaryPublicId: cloudinaryIdSchema,
    order: z.number().int().min(0).max(10000).default(0),
    active: z.boolean().default(true),
  })
  .strict();

export const eventUpdateSchema = eventCreateSchema.partial().strict();

export const siteSettingsUpdateSchema = z
  .object({
    businessName: bilingualOptionalSchema,
    tagline: bilingualOptionalSchema,
    about: bilingualOptionalSchema,
    address: bilingualOptionalSchema,
    hours: bilingualOptionalSchema,
    marqueeTexts: z
      .object({
        en: z.array(singleLineOptional(160, "Marquee item").min(1)).max(20).default([]),
        ml: z.array(singleLineOptional(160, "Malayalam marquee item").min(1)).max(20).default([]),
      })
      .strict()
      .default({ en: [], ml: [] }),
    phone: z
      .string()
      .trim()
      .max(30)
      .refine((val) => val === "" || validatePhoneNumber(val).ok, {
        message: "Phone number must be 7–15 digits",
      })
      .default(""),
    email: z
      .string()
      .trim()
      .max(254)
      .refine(
        (val) =>
          val === "" ||
          (!hasUnsafeControlChars(val, { allowNewlines: false }) && EMAIL_ADDRESS_REGEX.test(val)),
        {
          message: "Invalid email address",
        },
      )
      .default(""),
    socialLinks: z
      .object({
        facebook: optionalHttpsUrlSchema,
        instagram: optionalHttpsUrlSchema,
        whatsapp: z
          .string()
          .trim()
          .max(300)
          .refine((val) => validateWhatsappInput(val), {
            message: "WhatsApp must be a valid phone number or https://wa.me/... link",
          })
          .default(""),
        youtube: optionalHttpsUrlSchema,
      })
      .strict()
      .default({ facebook: "", instagram: "", whatsapp: "", youtube: "" }),
    mapLink: optionalHttpsUrlSchema,
    mapEmbedUrl: optionalHttpsUrlSchema,
  })
  .strict();

export const adminBroadcastEmailSchema = z
  .object({
    subject: singleLineOptional(160, "Subject").min(2, "Subject is required"),
    message: multiLineOptional(5000, "Message").min(5, "Message must be at least 5 characters"),
    audience: z.enum(["verified", "all"]).default("verified"),
    includeAdminSelf: z.boolean().default(false),
    ctaLabel: singleLineOptional(80, "CTA label").default(""),
    ctaUrl: optionalActionLinkSchema,
  })
  .strict();
