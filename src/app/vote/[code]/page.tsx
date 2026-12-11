import { type Metadata } from "next";

import { DeviceTheme } from "~/app/components/device-theme";
import { LiveVotingSession } from "~/app/components/live-voting-session";
import { pageOpenGraph } from "~/lib/site";
import { showPage } from "~/server/shows";
import { api } from "~/trpc/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code, name } = await showPage("vote", (await params).code);

  return {
    title: `Vote in ${name}`,
    description:
      "Join from your phone and vote for each award as it comes up on the big screen.",
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    },
    openGraph: pageOpenGraph(`/vote/${code}`),
  };
}

export default async function VotePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await showPage("vote", (await params).code);
  const show = await api.award.getActiveCategory({ code });
  // The voter's own votes in the active category, so a voter who has voted
  // sees it straight away instead of an empty form
  const activeCategory = show.category;
  const initialMyVotes =
    activeCategory && activeCategory.type !== "AGGREGATE"
      ? {
          categoryId: activeCategory.id,
          // None while nobody has voted in it, without reading them
          votes: activeCategory.noVotesYet
            ? []
            : await api.award.getMyVotes({ categoryId: activeCategory.id }),
        }
      : undefined;

  return (
    <>
      <DeviceTheme />
      <LiveVotingSession
        initialShow={show}
        initialMyVotes={initialMyVotes}
        code={code}
      />
    </>
  );
}
