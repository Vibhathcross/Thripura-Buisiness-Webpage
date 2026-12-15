import { afterEach, describe, expect, it } from "vitest";
import { getEnv, resetEnvCache } from "@/lib/env";

describe("Environment validation (getEnv)", () => {
  afterEach(() => {
    resetEnvCache();
  });

  it("validates a complete valid configuration", () => {
    const env = getEnv({
      NODE_ENV: "development",
      MONGODB_URI: "mongodb+srv://user:pass@cluster.mongodb.net/db",
      AUTH_SECRET: "a".repeat(32),
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });

    expect(env.MONGODB_URI).toContain("mongodb+srv://");
    expect(env.AUTH_SECRET).toHaveLength(32);
  });

  it("throws when MONGODB_URI is missing or has an invalid scheme", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "development",
        MONGODB_URI: "postgres://invalid",
        AUTH_SECRET: "a".repeat(32),
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it("throws when AUTH_SECRET is shorter than 32 chars", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "development",
        MONGODB_URI: "mongodb://localhost:27017/thripura",
        AUTH_SECRET: "too-short",
      }),
    ).toThrow(/AUTH_SECRET/);
  });

  it("requires https:// NEXT_PUBLIC_APP_URL in production", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "production",
        MONGODB_URI: "mongodb+srv://user:pass@cluster.mongodb.net/db",
        AUTH_SECRET: "a".repeat(32),
        NEXT_PUBLIC_APP_URL: "http://example.com",
      }),
    ).toThrow(/https:\/\//);
  });
});
