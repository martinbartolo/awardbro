import { type Metadata } from "next";

import { LivePresentation } from "~/app/components/live-presentation";
import { pageOpenGraph } from "~/lib/site";
import { showPage } from "~/server/shows";
import { api } from "~/trpc/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code, name } = await showPage("present", (await params).code);

  return {
    title: `${name} on the big screen`,
    description: "Put this on the TV. The live count and the reveal play here.",
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    },
    openGraph: pageOpenGraph(`/present/${code}`),
  };
}

export default async function PresentPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await showPage("present", (await params).code);
  const session = await api.award.getSession({ code, bigScreen: true });

  return <LivePresentation initialSession={session} code={code} />;
}
