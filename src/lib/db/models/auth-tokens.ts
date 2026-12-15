import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IAccount {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: string;
  provider: string;
  providerAccountId: string;
  refresh_token?: string;
  access_token?: string;
  expires_at?: number;
  token_type?: string;
  scope?: string;
  id_token?: string;
  session_state?: string;
  createdAt: Date;
  updatedAt: Date;
}

const accountSchema = new Schema<IAccount>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    provider: { type: String, required: true },
    providerAccountId: { type: String, required: true },
    refresh_token: { type: String },
    access_token: { type: String },
    expires_at: { type: Number },
    token_type: { type: String },
    scope: { type: String },
    id_token: { type: String },
    session_state: { type: String },
  },
  {
    timestamps: true,
    strict: true,
    collection: "accounts",
  },
);

accountSchema.index({ provider: 1, providerAccountId: 1 }, { unique: true });
accountSchema.index({ userId: 1 });

export const AccountModel: Model<IAccount> =
  (models.Account as Model<IAccount> | undefined) ?? model<IAccount>("Account", accountSchema);

export interface ISession {
  _id: Types.ObjectId;
  sessionToken: string;
  userId: Types.ObjectId;
  expires: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    sessionToken: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expires: { type: Date, required: true },
  },
  {
    timestamps: true,
    strict: true,
    collection: "sessions",
  },
);

sessionSchema.index({ userId: 1 });
sessionSchema.index({ expires: 1 }, { expireAfterSeconds: 0 });

export const SessionModel: Model<ISession> =
  (models.Session as Model<ISession> | undefined) ?? model<ISession>("Session", sessionSchema);

export interface IVerificationToken {
  _id: Types.ObjectId;
  identifier: string;
  tokenHash: string;
  expires: Date;
  createdAt: Date;
  updatedAt: Date;
}

const verificationTokenSchema = new Schema<IVerificationToken>(
  {
    identifier: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, unique: true },
    expires: { type: Date, required: true },
  },
  {
    timestamps: true,
    strict: true,
    collection: "verification_tokens",
  },
);

verificationTokenSchema.index({ identifier: 1, tokenHash: 1 }, { unique: true });
verificationTokenSchema.index({ expires: 1 }, { expireAfterSeconds: 0 });

export const VerificationTokenModel: Model<IVerificationToken> =
  (models.VerificationToken as Model<IVerificationToken> | undefined) ??
  model<IVerificationToken>("VerificationToken", verificationTokenSchema);

export interface IPasswordResetToken {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const passwordResetTokenSchema = new Schema<IPasswordResetToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    strict: true,
    collection: "password_reset_tokens",
  },
);

passwordResetTokenSchema.index({ userId: 1 });
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetTokenModel: Model<IPasswordResetToken> =
  (models.PasswordResetToken as Model<IPasswordResetToken> | undefined) ??
  model<IPasswordResetToken>("PasswordResetToken", passwordResetTokenSchema);
