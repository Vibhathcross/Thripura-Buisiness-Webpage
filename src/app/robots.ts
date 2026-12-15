import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "https://thripura-offsets.vercel.app"
  ).replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/en", "/ml"],
        disallow: ["/api/", "/en/admin", "/ml/admin", "/en/dashboard", "/ml/dashboard"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
