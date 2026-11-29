import { type Metadata } from "next";

import { HOME_IMAGE, pageOpenGraph } from "~/lib/site";

import { CreatePageContent } from "./create-page-content";

export const metadata: Metadata = {
  title: "Create a show",
  description:
    "Name your show and pick a password. Then add the categories, and everyone votes on their phone.",
  alternates: { canonical: "/create" },
  openGraph: pageOpenGraph("/create", HOME_IMAGE),
};

export default function CreatePage() {
  return <CreatePageContent />;
}
