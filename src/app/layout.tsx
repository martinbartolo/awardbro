import "~/styles/globals.css";

import { type Metadata } from "next";
import { Fredoka } from "next/font/google";

import { SiteAnalytics } from "~/app/components/site-analytics";
import { ThemeColor } from "~/app/components/theme-color";
import { IconProvider } from "~/components/icon-provider";
import { Toaster } from "~/components/ui/sonner";
import { env } from "~/env";
import { OPEN_GRAPH, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "~/lib/site";
import { TRPCReactProvider } from "~/trpc/react";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: {
    default: SITE_TITLE,
    template: "%s | AwardBro",
  },
  description: SITE_DESCRIPTION,
  authors: [{ name: "Martin Bartolo" }],
  creator: "Martin Bartolo",
  publisher: "Martin Bartolo",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  category: "technology",
  // Pages pass on only the site's address, never a show page's path with its room code (to
  // analytics, which records referrers, or to a picture's host)
  referrer: "strict-origin",
  // No url here: every page would inherit it. Each page sets its own.
  openGraph: OPEN_GRAPH,
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // Pages put their theme on <html> (data-theme), the vote page before React starts
    <html
      lang="en"
      className={fredoka.variable}
      dir="ltr"
      suppressHydrationWarning
    >
      <body>
        <ThemeColor />
        <IconProvider>
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </IconProvider>
        <Toaster />
        {/* Their scripts are served only on Vercel */}
        {env.VERCEL && <SiteAnalytics />}
      </body>
    </html>
  );
}
