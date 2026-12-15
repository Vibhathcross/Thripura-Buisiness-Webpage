import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required")
    .refine(
      (val) => val.startsWith("mongodb://") || val.startsWith("mongodb+srv://"),
      "MONGODB_URI must start with mongodb:// or mongodb+srv://",
    ),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  AUTH_URL: z.string().url().optional(),
  AUTH_GOOGLE_ID: z.string().optional().default(""),
  AUTH_GOOGLE_SECRET: z.string().optional().default(""),
  EMAIL_PROVIDER: z.enum(["resend", "smtp"]).optional().default("resend"),
  RESEND_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default("Thripura Offsets <noreply@example.com>"),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional().default(""),
  TURNSTILE_SECRET_KEY: z.string().optional().default(""),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(""),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(""),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  NEXT_PUBLIC_PUSHER_KEY: z.string().optional().default(""),
  NEXT_PUBLIC_PUSHER_CLUSTER: z.string().optional().default("ap2"),
  PUSHER_APP_ID: z.string().optional().default(""),
  PUSHER_SECRET: z.string().optional().default(""),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Validates required environment variables at startup/first access.
 * Throws a descriptive error if required server secrets are missing or malformed.
 */
export function getEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  if (cachedEnv && rawEnv === process.env) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }

  // Enforce HTTPS for non-localhost production deployments
  if (parsed.data.NODE_ENV === "production") {
    const appUrl = parsed.data.NEXT_PUBLIC_APP_URL;
    const isLocalhost =
      appUrl.startsWith("http://localhost:") ||
      appUrl.startsWith("http://127.0.0.1:") ||
      appUrl === "http://localhost" ||
      appUrl === "http://127.0.0.1";
    if (!appUrl.startsWith("https://") && !isLocalhost) {
      throw new Error(
        "Invalid environment configuration:\n  - NEXT_PUBLIC_APP_URL must use https:// in production",
      );
    }
  }

  if (rawEnv === process.env) {
    cachedEnv = parsed.data;
  }
  return parsed.data;
}

/**
 * Helper for tests to clear the cached env snapshot.
 */
export function resetEnvCache(): void {
  cachedEnv = null;
}

export { serverEnvSchema };
