import { getEnv } from "@/lib/env";

/**
 * Runs once when a Next.js server instance starts.
 * Validates environment configuration eagerly before handling requests.
 */
export function register(): void {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.SKIP_ENV_VALIDATION !== "1"
  ) {
    getEnv();
  }
}
