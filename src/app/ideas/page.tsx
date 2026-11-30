import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { type Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "~/app/components/json-ld";
import { HOME_IMAGE, pageOpenGraph } from "~/lib/site";
import { IDEAS_INDEX_STRUCTURED_DATA } from "~/lib/structured-data";
import { IDEAS_PATH, ideasPath, TEMPLATES } from "~/lib/templates";

const IDEAS_INTRO =
  "Ready sets of awards for an office party, friends, family, a sports team or an Oscars night. Open one as a show, change anything you like, and everyone votes on their phone.";

export const metadata: Metadata = {
  title: "Award ideas",
  description: IDEAS_INTRO,
  alternates: { canonical: IDEAS_PATH },
  openGraph: pageOpenGraph(IDEAS_PATH, HOME_IMAGE),
};

export default function IdeasPage() {
  return (
    <>
      <JsonLd data={IDEAS_INDEX_STRUCTURED_DATA} />
      <h1 className="mt-5 text-4xl leading-tight font-bold text-balance sm:text-5xl">
        Award ideas
      </h1>
      <p className="text-muted-foreground mt-3 mb-8 text-lg leading-snug">
        {IDEAS_INTRO}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map(template => (
          <li key={template.slug}>
            <Link
              href={ideasPath(template)}
              className="bg-card shadow-soft hover:bg-accent/50 focus-visible:ring-ring group flex h-full flex-col rounded-2xl p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="flex items-center justify-between gap-2 text-lg font-semibold">
                {template.page.heading}
                <ArrowRightIcon
                  weight="bold"
                  className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                />
              </span>
              <span className="text-muted-foreground mt-1 text-sm leading-snug">
                {template.categories
                  .slice(0, 3)
                  .map(c => c.name)
                  .join(", ")}{" "}
                and more
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
