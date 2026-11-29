import "~/styles/globals.css";

import { type Metadata } from "next";
import { Fredoka } from "next/font/google";

import { IconProvider } from "~/components/icon-provider";
import { Toaster } from "~/components/ui/sonner";
import { SITE_URL } from "~/lib/site";
import { TRPCReactProvider } from "~/trpc/react";

import ogImage from "./opengraph-image.png";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: {
    default: "AwardBro - Create Interactive Award Shows",
    template: "%s | AwardBro",
  },
  description:
    "Create interactive award shows with live voting and real-time results. Perfect for friends, team events, and more!",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
  keywords: [
    "award show platform",
    "live voting",
    "interactive awards",
    "team awards",
    "company awards",
    "real-time voting",
    "award ceremony",
    "event management",
    "team celebration",
    "live presentation",
  ],
  authors: [{ name: "Martin Bartolo" }],
  creator: "Martin Bartolo",
  publisher: "Martin Bartolo",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  category: "technology",
  openGraph: {
    type: "website",
    siteName: "AwardBro",
    title: "AwardBro - Create Interactive Award Shows",
    description:
      "Create interactive award shows with live voting and real-time results. Perfect for friends, team events, and more!",
    images: [
      {
        url: ogImage.src,
        width: ogImage.width,
        height: ogImage.height,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AwardBro - Create Interactive Award Shows",
    description:
      "Create interactive award shows with live voting and real-time results. Perfect for friends, team events, and more!",
    images: [
      {
        url: ogImage.src,
        width: ogImage.width,
        height: ogImage.height,
      },
    ],
  },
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
        <IconProvider>
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </IconProvider>
        <Toaster />
      </body>
    </html>
  );
}
