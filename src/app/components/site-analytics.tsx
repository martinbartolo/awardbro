"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { withoutRoomCode } from "~/lib/analytics";

const beforeSend = <Event extends { url: string }>(event: Event) => ({
  ...event,
  url: withoutRoomCode(event.url),
});

/**
 * Vercel Web Analytics (page views, referrers) and Speed Insights (real visitors' Core Web
 * Vitals). Both are cookie-free. Show pages are recorded without their room code.
 */
export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={beforeSend} />
      <SpeedInsights beforeSend={beforeSend} />
    </>
  );
}
