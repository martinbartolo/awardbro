import { type Metadata } from "next";

import { pageOpenGraph } from "~/lib/site";

import ogImage from "../opengraph-image.png";
import { CreatePageContent } from "./create-page-content";

export const metadata: Metadata = {
  title: "Create a show",
  description:
    "Name your show and pick a password. Then add the categories, and everyone votes on their phone.",
  alternates: { canonical: "/create" },
  openGraph: pageOpenGraph("/create", ogImage),
};

export default function CreatePage() {
  return <CreatePageContent />;
}
