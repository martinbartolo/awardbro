import "server-only";

import { votesFigure } from "~/lib/votes-figure";
import { db } from "~/server/db";

/**
 * The homepage's usage figure: votes cast so far, counted as ballots (one per voter per category,
 * so a ranking counts once, not once per place), rounded down (votesFigure).
 *
 * At build time a database that can't be reached leaves the figure out, so the build still
 * works. Afterwards the error is thrown, so Next keeps serving the last page it built (with its
 * figure) rather than caching one without it for a day.
 */
export async function votesCast() {
  try {
    const [row] = await db.$queryRaw<[{ ballots: number }]>`
      SELECT COUNT(*)::int AS ballots FROM (
        SELECT DISTINCT v."deviceId", n."categoryId"
        FROM "Vote" v JOIN "Nomination" n ON n.id = v."nominationId"
      ) AS cast_ballots`;
    return votesFigure(row.ballots);
  } catch (error) {
    if (process.env.NEXT_PHASE === "phase-production-build") return null;
    throw error;
  }
}
