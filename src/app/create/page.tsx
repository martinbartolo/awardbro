import { type Metadata } from "next";

import ogImage from "../opengraph-image.png";
import { CreatePageContent } from "./create-page-content";

export const metadata: Metadata = {
  title: "Create a show",
  description:
    "Name your show and pick a password. Then add the categories, and everyone votes on their phone.",
  alternates: { canonical: "/create" },
  openGraph: {
    title: "Create a show | AwardBro",
    description:
      "Name your show and pick a password. Then add the categories, and everyone votes on their phone.",
    type: "website",
    url: "/create",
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
    title: "Create a show | AwardBro",
    description:
      "Name your show and pick a password. Then add the categories, and everyone votes on their phone.",
    images: [
      {
        url: ogImage.src,
        width: ogImage.width,
        height: ogImage.height,
      },
    ],
  },
};

export default function CreatePage() {
  return <CreatePageContent />;
}
