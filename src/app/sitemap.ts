import { type MetadataRoute } from "next";

import { SITE_URL } from "~/lib/site";
import { api } from "~/trpc/server";

// Force dynamic rendering since tRPC server API uses headers()
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    // Get all public sessions
    const sessions = await api.award.getPublicSessions();

    const sessionUrls = sessions.map(session => ({
      url: new URL(`/vote/${session.code}`, SITE_URL).href,
      lastModified: new Date(session.updatedAt),
      changeFrequency: "hourly" as const,
      priority: 0.8,
    }));

    return [
      {
        url: SITE_URL.href,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 1,
      },
      {
        url: new URL("/create", SITE_URL).href,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.9,
      },
      ...sessionUrls,
    ];
  } catch (error) {
    // On error, return just the static pages
    console.error("Failed to generate sitemap:", error);
    return [
      {
        url: SITE_URL.href,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 1,
      },
      {
        url: new URL("/create", SITE_URL).href,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.9,
      },
    ];
  }
}
