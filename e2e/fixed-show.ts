import { Client } from "pg";

import { testDatabaseUrl } from "../src/test/integration/database-url";

/**
 * A show written straight into the test database with fixed ids, votes and room code, so pages
 * look exactly the same on every run (a column's colour is seeded by its category's id, and the
 * QR code and count by the code and votes). For the screenshot comparisons.
 *
 * Three awards: two already revealed, then "Moment of the Year" on the big screen at the stage
 * asked for. The code has a 0, which generated codes never do, so it can't clash with a real one.
 */
export async function fixedShow(
  code: string,
  stage: {
    votingClosed?: boolean;
    revealed?: boolean;
    hideVoteCounts?: boolean;
    winnerOnly?: boolean;
  } = {},
) {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    const id = (name: string) => `${code}-${name}`;
    await client.query(`DELETE FROM "Session" WHERE code = $1`, [code]);
    await client.query(
      `INSERT INTO "Session"(id, name, code, "updatedAt") VALUES ($1, 'The Office Awards', $2, now())`,
      [id("show"), code],
    );
    const categories = [
      ["first", "Best Desk Snack", 0, false, true, true],
      ["second", "Unsung Hero", 1, false, true, true],
      [
        "moment",
        "Moment of the Year",
        2,
        true,
        stage.votingClosed ?? false,
        stage.revealed ?? false,
      ],
    ] as const;
    for (const [
      key,
      name,
      position,
      isActive,
      closed,
      revealed,
    ] of categories) {
      await client.query(
        `INSERT INTO "Category"(id, name, "sessionId", position, type, "isActive", "votingClosed", revealed, "hideVoteCounts", "winnerOnly", "updatedAt")
         VALUES ($1, $2, $3, $4, 'NORMAL', $5, $6, $7, $8, $9, now())`,
        [
          id(key),
          name,
          id("show"),
          position,
          isActive,
          closed,
          revealed,
          key === "moment" && (stage.hideVoteCounts ?? false),
          key === "moment" && (stage.winnerOnly ?? false),
        ],
      );
    }
    const nominations = [
      ["karaoke", "The karaoke duet", 9],
      ["reply-all", "The reply-all incident", 7],
      ["surprise", "The surprise party", 4],
      ["fire-alarm", "The fire alarm", 3],
    ] as const;
    let voter = 0;
    for (const [key, name, votes] of nominations) {
      await client.query(
        `INSERT INTO "Nomination"(id, name, "categoryId", "updatedAt") VALUES ($1, $2, $3, now())`,
        [id(key), name, id("moment")],
      );
      for (let vote = 0; vote < votes; vote++) {
        voter++;
        await client.query(
          `INSERT INTO "Vote"(id, "deviceId", "nominationId") VALUES ($1, $2, $3)`,
          [id(`vote-${voter}`), id(`device-${voter}`), id(key)],
        );
      }
    }
  } finally {
    await client.end();
  }
}
