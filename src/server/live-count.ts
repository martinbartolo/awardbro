import "server-only";

import { type PrismaClient } from "~/generated/prisma/client";
import { hidesVoterCount, pointsOf, votersFromPoints } from "~/lib/scoring";

/**
 * How many people have voted in a category, as the big screen and the run view show it while
 * voting is open (`estimatedVoters`, see scoring.ts), worked out by the database from the
 * category's votes rather than by scoring each nomination. The live events send it with each
 * `votes` event (event-hub.ts), so those pages don't fetch it as votes come in.
 *
 * Public, so it's null where the audience doesn't get it (`hidesVoterCount`): once the category is
 * revealed, and for an aggregate. Undefined if there's no such category.
 */
export const readLiveCount = async (
  client: Pick<PrismaClient, "category" | "vote">,
  categoryId: string,
) => {
  const [category, votes] = await Promise.all([
    client.category.findUnique({
      where: { id: categoryId },
      select: {
        type: true,
        rankingTop: true,
        revealed: true,
        _count: { select: { nominations: true } },
      },
    }),
    // Every vote, and the ranked ones (counting and adding up ranks leave out a null rank)
    client.vote.aggregate({
      where: { nomination: { categoryId } },
      _count: { _all: true, rank: true },
      _sum: { rank: true },
    }),
  ]);
  if (!category) return undefined;
  if (hidesVoterCount(category, false)) return null;
  const points = pointsOf(category, votes._count._all, {
    count: votes._count.rank,
    rankSum: votes._sum.rank ?? 0,
  });
  return votersFromPoints(category, points, category._count.nominations);
};
