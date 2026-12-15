import { describe, expect, it } from "vitest";
import mongoose, { trusted } from "mongoose";
import "@/lib/db/mongoose";
import {
  AccountModel,
  AuditLogModel,
  BannerModel,
  ConversationModel,
  EventModel,
  MessageModel,
  OfferModel,
  PasswordResetTokenModel,
  ServiceModel,
  SessionModel,
  SiteSettingsModel,
  UserModel,
  VerificationTokenModel,
} from "@/lib/db/models";

describe("Mongoose Models & Indexes", () => {
  it("registers all required collections", () => {
    expect(UserModel.collection.collectionName).toBe("users");
    expect(AccountModel.collection.collectionName).toBe("accounts");
    expect(SessionModel.collection.collectionName).toBe("sessions");
    expect(VerificationTokenModel.collection.collectionName).toBe("verification_tokens");
    expect(PasswordResetTokenModel.collection.collectionName).toBe("password_reset_tokens");
    expect(SiteSettingsModel.collection.collectionName).toBe("site_settings");
    expect(BannerModel.collection.collectionName).toBe("banners");
    expect(ServiceModel.collection.collectionName).toBe("services");
    expect(OfferModel.collection.collectionName).toBe("offers");
    expect(EventModel.collection.collectionName).toBe("events");
    expect(ConversationModel.collection.collectionName).toBe("conversations");
    expect(MessageModel.collection.collectionName).toBe("messages");
    expect(AuditLogModel.collection.collectionName).toBe("audit_logs");
  });

  it("configures TTL index on password_reset_tokens and verification_tokens", () => {
    const resetIndexes = PasswordResetTokenModel.schema.indexes();
    const ttlIndex = resetIndexes.find(([fields]) => "expiresAt" in fields);
    expect(ttlIndex).toBeDefined();
    expect(ttlIndex?.[1]?.expireAfterSeconds).toBe(0);

    const verifyIndexes = VerificationTokenModel.schema.indexes();
    const verifyTtl = verifyIndexes.find(([fields]) => "expires" in fields);
    expect(verifyTtl?.[1]?.expireAfterSeconds).toBe(0);
  });

  it("enforces unique userId on conversations and compound index on messages", () => {
    const userIdPath = ConversationModel.schema.path("userId");
    expect(userIdPath.options.unique).toBe(true);

    const msgIndexes = MessageModel.schema.indexes();
    const convCreatedIndex = msgIndexes.find(
      ([fields]) => fields.conversationId === 1 && fields.createdAt === -1,
    );
    expect(convCreatedIndex).toBeDefined();
  });

  it("enforces strict mode and defaults role to 'user' on UserModel", () => {
    expect(UserModel.schema.get("strict")).toBe(true);
    expect(UserModel.schema.path("role").options.default).toBe("user");
    expect(UserModel.schema.path("preferredLanguage").options.default).toBe("en");
  });

  it("allows server-trusted operator queries while keeping sanitizeFilter enabled", () => {
    const trustedFilter = mongoose.sanitizeFilter({ unreadForAdmin: trusted({ $gt: 0 }) });
    expect(trustedFilter.unreadForAdmin).toMatchObject({ $gt: 0 });
    expect(() => ConversationModel.find(trustedFilter).cast(ConversationModel)).not.toThrow();

    const untrustedFilter = mongoose.sanitizeFilter({ unreadForAdmin: { $gt: 0 } });
    expect(untrustedFilter.unreadForAdmin).toEqual({ $eq: { $gt: 0 } });
    expect(() => ConversationModel.find(untrustedFilter).cast(ConversationModel)).toThrow();
  });
});
