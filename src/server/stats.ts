import "server-only";

import { db } from "~/server/db";

/**
 * How many votes have been cast, rounded down to the thousand ("Over 7,000"), for the homepage.
 * Nothing while there are fewer than a thousand, or when the database can't be reached (the page
 * still renders without it).
 */
export async function votesCast(): Promise<number | null> {
  try {
    const votes = await db.vote.count();
    return votes >= 1000 ? Math.floor(votes / 1000) * 1000 : null;
  } catch {
    return null;
  }
}
