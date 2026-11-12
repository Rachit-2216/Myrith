import type { MetadataRoute } from "next";
import { site } from "@/content/product";
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || site.origin;
  if (!origin) return [];
  return ["", "/features", "/download", "/docs", "/privacy", "/changelog"].map(
    (path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : 0.7,
    }),
  );
}
