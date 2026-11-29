import "server-only";

import { votesFigure } from "~/lib/votes-figure";
import { db } from "~/server/db";

/** Below this many voters, the biggest show isn't worth a mention */
const BIG_SHOW = 50;

/**
 * The homepage's usage figures, counted from the database:
 * - votes cast so far, as ballots (one per voter per category, so a ranking counts once, not once
 *   per place), rounded down (votesFigure);
 * - the most people who have voted in one show, once that's at least BIG_SHOW.
 *
 * At build time a database that can't be reached leaves the figures out, so the build still
 * works. Afterwards the error is thrown, so Next keeps serving the last page it built (with its
 * figures) rather than caching one without them for a day.
 */
export async function showStats() {
  try {
    const [row] = await db.$queryRaw<
      [{ ballots: number; biggestShow: number | null }]
    >`
      SELECT
        (SELECT COUNT(*)::int FROM (
          SELECT DISTINCT v."deviceId", n."categoryId"
          FROM "Vote" v JOIN "Nomination" n ON n.id = v."nominationId"
        ) AS cast_ballots) AS "ballots",
        (SELECT MAX(voters)::int FROM (
          SELECT COUNT(DISTINCT v."deviceId") AS voters
          FROM "Vote" v
          JOIN "Nomination" n ON n.id = v."nominationId"
          JOIN "Category" c ON c.id = n."categoryId"
          GROUP BY c."sessionId"
        ) AS per_show) AS "biggestShow"`;
    return {
      votes: votesFigure(row.ballots),
      biggestShow:
        row.biggestShow !== null && row.biggestShow >= BIG_SHOW
          ? row.biggestShow
          : null,
    };
  } catch (error) {
    if (process.env.NEXT_PHASE === "phase-production-build") {
      return { votes: null, biggestShow: null };
    }
    throw error;
  }
}
