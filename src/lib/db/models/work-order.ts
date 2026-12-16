import { Schema, model, models, type Model, type Types } from "mongoose";
import { bilingualRequiredSchema, type BilingualText } from "./shared";
import type { IMessageAttachment } from "./chat";

export type WorkOrderStatus =
  "submitted" | "confirmed" | "reviewing" | "in_progress" | "ready" | "completed" | "cancelled";

export type WorkOrderPaymentStatus = "unpaid" | "partial" | "paid";

export interface IWorkOrder {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  serviceId?: Types.ObjectId | null;
  serviceTitle: BilingualText;
  mobileNumber: string;
  workNote: string;
  copies?: number | null;
  dueDate?: Date | null;
  paperOrFinish: string;
  attachments: IMessageAttachment[];
  status: WorkOrderStatus;
  paymentStatus: WorkOrderPaymentStatus;
  quotedAmount?: number | null;
  paymentNote: string;
  adminNote: string;
  adminAttachments: IMessageAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

const workAttachmentSchema = new Schema<IMessageAttachment>(
  {
    url: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    sizeBytes: { type: Number, required: true, min: 1 },
  },
  { _id: false, strict: true },
);

const workOrderSchema = new Schema<IWorkOrder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: "Service",
      required: false,
      default: null,
    },
    serviceTitle: {
      type: bilingualRequiredSchema,
      required: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 25,
    },
    workNote: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    copies: {
      type: Number,
      default: null,
      min: 1,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    paperOrFinish: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    attachments: {
      type: [workAttachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: [
        "submitted",
        "confirmed",
        "reviewing",
        "in_progress",
        "ready",
        "completed",
        "cancelled",
      ],
      required: true,
      default: "submitted",
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "partial", "paid"],
      required: true,
      default: "unpaid",
    },
    quotedAmount: {
      type: Number,
      default: null,
      min: 0,
    },
    paymentNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    adminNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    adminAttachments: {
      type: [workAttachmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: true,
    collection: "work_orders",
  },
);

workOrderSchema.index({ userId: 1, createdAt: -1 });
workOrderSchema.index({ status: 1, createdAt: -1 });
workOrderSchema.index({ paymentStatus: 1, createdAt: -1 });

export const WorkOrderModel: Model<IWorkOrder> =
  (models.WorkOrder as Model<IWorkOrder> | undefined) ??
  model<IWorkOrder>("WorkOrder", workOrderSchema);
