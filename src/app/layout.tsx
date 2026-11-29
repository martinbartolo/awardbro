import "~/styles/globals.css";

import { type Metadata } from "next";
import { Fredoka } from "next/font/google";

import { IconProvider } from "~/components/icon-provider";
import { Toaster } from "~/components/ui/sonner";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "~/lib/site";
import { TRPCReactProvider } from "~/trpc/react";

import ogImage from "./opengraph-image.png";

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
  icons: [{ rel: "icon", url: "/favicon.ico" }],
  authors: [{ name: "Martin Bartolo" }],
  creator: "Martin Bartolo",
  publisher: "Martin Bartolo",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  category: "technology",
  // No url here: every page would inherit it. The homepage sets its own.
  openGraph: {
    type: "website",
    siteName: "AwardBro",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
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
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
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
