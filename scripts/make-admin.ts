import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "../src/lib/db/mongoose";
import { AuditLogModel, UserModel } from "../src/lib/db/models";

function loadLocalEnv(): void {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (fs.existsSync(filePath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(filePath);
    }
  }
}

async function makeAdmin(): Promise<void> {
  loadLocalEnv();

  const rawArg = process.argv[2]?.trim() ?? "";
  const emailSchema = z.string().email("Please provide a valid email address.");
  const parsed = emailSchema.safeParse(rawArg.toLowerCase());

  if (!parsed.success) {
    console.error("Usage: npm run make-admin -- user@example.com");
    console.error(parsed.error.issues[0]?.message ?? "Invalid email");
    process.exit(1);
  }

  const email = parsed.data;
  await connectDB();

  const user = await UserModel.findOne({ email: { $eq: email } });
  if (!user) {
    console.error(`No user found with email: ${email}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  if (user.role === "admin") {
    console.log(`User ${email} is already an admin.`);
    await mongoose.disconnect();
    return;
  }

  user.role = "admin";
  await user.save();

  await AuditLogModel.create({
    actorId: user._id,
    actorEmail: "cli:make-admin",
    action: "user.promote_admin",
    targetType: "User",
    targetId: user._id.toString(),
    details: { promotedEmail: email },
    ip: "127.0.0.1",
  });

  console.log(`Successfully promoted ${email} to admin.`);
  await mongoose.disconnect();
}

makeAdmin().catch((err: unknown) => {
  console.error("Failed to promote admin:", err);
  process.exit(1);
});
