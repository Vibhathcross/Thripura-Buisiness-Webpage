import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "https://thripura-offsets.vercel.app"
  ).replace(/\/$/, "");
  const paths = ["", "/services", "/offers", "/events", "/contact"];
  const now = new Date("2026-12-15T00:00:00Z");

  return ["en", "ml"].flatMap((locale) =>
    paths.map((path) => ({
      url: `${baseUrl}/${locale}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1.0 : 0.8,
    })),
  );
}
