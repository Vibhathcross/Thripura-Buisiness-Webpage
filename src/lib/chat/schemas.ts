import { z } from "zod";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import { hasUnsafeControlChars, isValidCloudinaryPublicId } from "@/lib/validation/rules";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
export const MAX_CHAT_MESSAGE_LENGTH = 2000;
export const MAX_CHAT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export const chatAttachmentInputSchema = z
  .object({
    url: z
      .string()
      .trim()
      .max(600)
      .refine(
        (val) => {
          if (hasUnsafeControlChars(val, { allowNewlines: false })) return false;
          const safe = sanitizeExternalUrl(val);
          if (!safe) return false;
          try {
            return new URL(safe).hostname === "res.cloudinary.com";
          } catch {
            return false;
          }
        },
        {
          message: "Attachment URL must be a valid Cloudinary https:// URL",
        },
      ),
    cloudinaryPublicId: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .refine((val) => isValidCloudinaryPublicId(val), {
        message: "Invalid attachment asset ID",
      }),
    mimeType: z.enum([
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
      "audio/webm",
      "audio/ogg",
      "audio/mp4",
      "audio/mpeg",
      "audio/wav",
    ]),
    originalName: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
        message: "Invalid filename",
      }),
    sizeBytes: z.number().int().min(1).max(MAX_CHAT_ATTACHMENT_BYTES),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    conversationId: z.string().regex(OBJECT_ID_REGEX, "Invalid conversation ID").optional(),
    text: z
      .string()
      .trim()
      .max(MAX_CHAT_MESSAGE_LENGTH)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: true }), {
        message: "Message contains unsupported control characters",
      })
      .default(""),
    attachments: z.array(chatAttachmentInputSchema).max(3).default([]),
  })
  .strict()
  .refine((data) => data.text.length > 0 || data.attachments.length > 0, {
    message: "Message text or attachment is required",
  });

export const markReadSchema = z
  .object({
    conversationId: z.string().regex(OBJECT_ID_REGEX, "Invalid conversation ID").optional(),
  })
  .strict();

export const typingEventSchema = z
  .object({
    conversationId: z.string().regex(OBJECT_ID_REGEX, "Invalid conversation ID").optional(),
    isTyping: z.boolean(),
  })
  .strict();

export const conversationStatusSchema = z
  .object({
    status: z.enum(["open", "resolved"]),
  })
  .strict();
