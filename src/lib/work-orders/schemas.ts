import { z } from "zod";
import { chatAttachmentInputSchema } from "@/lib/chat/schemas";
import type { IWorkOrder, WorkOrderPaymentStatus, WorkOrderStatus } from "@/lib/db/models";
import {
  hasUnsafeControlChars,
  isValidCalendarYearDate,
  validatePhoneNumber,
} from "@/lib/validation/rules";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

export const WORK_ORDER_STATUSES = [
  "submitted",
  "confirmed",
  "reviewing",
  "in_progress",
  "ready",
  "completed",
  "cancelled",
] as const;

export const WORK_ORDER_PAYMENT_STATUSES = ["unpaid", "partial", "paid"] as const;

export const createWorkOrderSchema = z
  .object({
    serviceId: z.string().regex(OBJECT_ID_REGEX, "Invalid service ID").nullable().optional(),
    customServiceTitle: z
      .string()
      .trim()
      .max(180)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
        message: "Service title contains unsupported control characters.",
      })
      .optional()
      .default(""),
    mobileNumber: z
      .string()
      .trim()
      .min(7, "Mobile number is required (7–15 digits).")
      .max(25)
      .refine((val) => validatePhoneNumber(val).ok, {
        message: "Enter a valid mobile number (7–15 digits, e.g. +91 9876543210).",
      }),
    workNote: z
      .string()
      .trim()
      .min(5, "Please describe the work requirements (minimum 5 characters).")
      .max(3000)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: true }), {
        message: "Work description contains unsupported control characters.",
      }),
    copies: z.number().int().min(1).max(1_000_000).nullable().optional(),
    dueDate: z
      .string()
      .trim()
      .max(64)
      .nullable()
      .optional()
      .refine((val) => isValidCalendarYearDate(val, { minYear: 1900, maxYear: 2100 }), {
        message: "Enter a valid due date (year 1900–2100).",
      }),
    paperOrFinish: z
      .string()
      .trim()
      .max(200)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
        message: "Paper/finish specification contains unsupported characters.",
      })
      .optional()
      .default(""),
    attachments: z.array(chatAttachmentInputSchema).max(3).default([]),
  })
  .strict();

export const updateWorkOrderStatusSchema = z
  .object({
    status: z.enum(WORK_ORDER_STATUSES),
    paymentStatus: z.enum(WORK_ORDER_PAYMENT_STATUSES).optional(),
    quotedAmount: z.number().min(0).max(10_000_000).nullable().optional(),
    paymentNote: z
      .string()
      .trim()
      .max(300)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
        message: "Payment note contains unsupported control characters.",
      })
      .optional(),
    adminNote: z
      .string()
      .trim()
      .max(1000)
      .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: true }), {
        message: "Reply note contains unsupported control characters.",
      })
      .optional()
      .default(""),
    adminAttachments: z.array(chatAttachmentInputSchema).max(2).optional(),
  })
  .strict();

export interface WorkOrderDto {
  id: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  serviceId: string | null;
  serviceTitle: { en: string; ml: string };
  mobileNumber: string;
  workNote: string;
  copies: number | null;
  dueDate: string | null;
  paperOrFinish: string;
  attachments: IWorkOrder["attachments"];
  status: WorkOrderStatus;
  paymentStatus: WorkOrderPaymentStatus;
  quotedAmount: number | null;
  paymentNote: string;
  adminNote: string;
  adminAttachments: IWorkOrder["attachments"];
  createdAt: string;
  updatedAt: string;
}

export function serializeWorkOrder(
  doc: IWorkOrder,
  customer?: { name?: string; email?: string } | null,
): WorkOrderDto {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    ...(customer
      ? {
          customerName: customer.name ?? "Customer",
          customerEmail: customer.email ?? "",
        }
      : {}),
    serviceId: doc.serviceId ? doc.serviceId.toString() : null,
    serviceTitle: {
      en: doc.serviceTitle?.en ?? "",
      ml: doc.serviceTitle?.ml ?? "",
    },
    mobileNumber: doc.mobileNumber ?? "",
    workNote: doc.workNote ?? "",
    copies: typeof doc.copies === "number" ? doc.copies : null,
    dueDate: doc.dueDate ? new Date(doc.dueDate).toISOString() : null,
    paperOrFinish: doc.paperOrFinish ?? "",
    attachments: (doc.attachments ?? []).map((a) => ({
      url: a.url,
      cloudinaryPublicId: a.cloudinaryPublicId,
      mimeType: a.mimeType,
      originalName: a.originalName,
      sizeBytes: a.sizeBytes,
    })),
    status: doc.status,
    paymentStatus: doc.paymentStatus ?? "unpaid",
    quotedAmount: typeof doc.quotedAmount === "number" ? doc.quotedAmount : null,
    paymentNote: doc.paymentNote ?? "",
    adminNote: doc.adminNote ?? "",
    adminAttachments: (doc.adminAttachments ?? []).map((a) => ({
      url: a.url,
      cloudinaryPublicId: a.cloudinaryPublicId,
      mimeType: a.mimeType,
      originalName: a.originalName,
      sizeBytes: a.sizeBytes,
    })),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}
