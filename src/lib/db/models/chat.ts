import { Schema, model, models, type Model, type Types } from "mongoose";

export type ConversationStatus = "open" | "resolved";
export type MessageSenderRole = "user" | "admin";

export interface IConversation {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  lastMessageAt: Date;
  lastMessagePreview: string;
  unreadForAdmin: number;
  unreadForUser: number;
  status: ConversationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    lastMessageAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lastMessagePreview: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    unreadForAdmin: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    unreadForUser: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["open", "resolved"],
      required: true,
      default: "open",
    },
  },
  {
    timestamps: true,
    strict: true,
    collection: "conversations",
  },
);

conversationSchema.index({ lastMessageAt: -1 });
conversationSchema.index({ status: 1, lastMessageAt: -1 });

export const ConversationModel: Model<IConversation> =
  (models.Conversation as Model<IConversation> | undefined) ??
  model<IConversation>("Conversation", conversationSchema);

export interface IMessageAttachment {
  url: string;
  cloudinaryPublicId: string;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}

const attachmentSchema = new Schema<IMessageAttachment>(
  {
    url: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    sizeBytes: { type: Number, required: true, min: 1 },
  },
  { _id: false, strict: true },
);

export interface IMessage {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: MessageSenderRole;
  text: string;
  attachments: IMessageAttachment[];
  createdAt: Date;
  updatedAt: Date;
  readAt?: Date | null;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderRole: {
      type: String,
      enum: ["user", "admin"],
      required: true,
    },
    text: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
    collection: "messages",
  },
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ senderId: 1, createdAt: -1 });

export const MessageModel: Model<IMessage> =
  (models.Message as Model<IMessage> | undefined) ?? model<IMessage>("Message", messageSchema);
