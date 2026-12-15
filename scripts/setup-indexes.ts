import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db/mongoose";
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
  WorkOrderModel,
} from "../src/lib/db/models";

function loadLocalEnv(): void {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (fs.existsSync(filePath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(filePath);
    }
  }
}

async function setupIndexes(): Promise<void> {
  loadLocalEnv();
  await connectDB();

  const modelsToIndex = [
    UserModel,
    AccountModel,
    SessionModel,
    VerificationTokenModel,
    PasswordResetTokenModel,
    SiteSettingsModel,
    BannerModel,
    ServiceModel,
    OfferModel,
    EventModel,
    ConversationModel,
    MessageModel,
    WorkOrderModel,
    AuditLogModel,
  ];

  // Ensure indexes only — strictly zero seed data is inserted.
  for (const m of modelsToIndex) {
    await m.createIndexes();
    console.log(`Indexes ensured for collection: ${m.collection.collectionName}`);
  }

  await mongoose.disconnect();
  console.log("Database index setup completed successfully.");
}

setupIndexes().catch((err: unknown) => {
  console.error("Failed to setup database indexes:", err);
  process.exit(1);
});
