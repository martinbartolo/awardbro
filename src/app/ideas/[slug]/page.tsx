import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { type Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CategoryTypeBadge } from "~/app/components/category-fields";
import { JsonLd } from "~/app/components/json-ld";
import { Button } from "~/components/ui/button";
import { HOME_IMAGE, pageOpenGraph } from "~/lib/site";
import { ideasStructuredData } from "~/lib/structured-data";
import { findTemplatePage, TEMPLATES } from "~/lib/templates";

type Props = { params: Promise<{ slug: string }> };

// One page per template, built with the site; any other address is a 404
export const dynamicParams = false;
export const generateStaticParams = () =>
  TEMPLATES.map(template => ({ slug: template.page.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const template = findTemplatePage((await params).slug);
  if (!template) return {};
  const path = `/ideas/${template.page.slug}`;
  return {
    title: template.page.heading,
    description: template.page.intro,
    alternates: { canonical: path },
    openGraph: pageOpenGraph(path, HOME_IMAGE),
  };
}

export default async function IdeaPage({ params }: Props) {
  const template = findTemplatePage((await params).slug);
  if (!template) notFound();
  const others = TEMPLATES.filter(t => t.slug !== template.slug);

  return (
    <>
      <JsonLd data={ideasStructuredData(template)} />
      <h1 className="mt-5 text-4xl leading-tight font-bold text-balance sm:text-5xl">
        {template.page.heading}
      </h1>
      <p className="text-muted-foreground mt-3 text-lg leading-snug">
        {template.page.intro}
      </p>

      <ol className="bg-card shadow-soft rounded-panel mt-8 divide-y p-2 sm:p-4">
        {template.categories.map(category => (
          <li key={category.name} className="px-3 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-lg font-semibold">{category.name}</h2>
              <CategoryTypeBadge
                type={category.type}
                rankingTop={category.rankingTop ?? null}
              />
            </div>
            {category.line && (
              <p className="text-muted-foreground mt-1 leading-snug">
                {category.line}
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-col items-start gap-3">
        <Button asChild size="pillLg" className="shadow-lift group">
          <Link href={`/create?template=${template.slug}`}>
            Create this show
            <ArrowRightIcon
              weight="bold"
              className="transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </Button>
        <p className="text-muted-foreground">
          Free, and nobody signs up. You can change, remove or add to the
          categories after.
        </p>
      </div>

      <nav aria-label="More award ideas" className="mt-14">
        <h2 className="text-lg font-semibold">More award ideas</h2>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {others.map(other => (
            <li key={other.slug}>
              <Link
                href={`/ideas/${other.page.slug}`}
                className="text-muted-foreground hover:text-foreground -my-3 inline-block py-3 underline-offset-4 hover:underline"
              >
                {other.page.heading}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/ideas"
              className="text-muted-foreground hover:text-foreground -my-3 inline-block py-3 underline-offset-4 hover:underline"
            >
              All award ideas
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
