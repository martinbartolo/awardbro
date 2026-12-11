import "server-only";

import { z } from "zod";

import { Prisma, type PrismaClient } from "~/generated/prisma/client";
import { type ActiveCategory } from "~/server/active-category";

/**
 * Live events: after a write, the server tells the show's open pages what changed. Events carry no
 * scores or votes: the database stays the only source of truth.
 *
 * - `show`: any host action: categories, nominations, the running order, a category's stage or
 *   reveal options, resetting votes, or deleting the show. Pages fetch the show again, except
 *   voters' phones, which get what they show in the event itself (`withShow` in event-hub.ts).
 *   `votesRemoved` when the action deleted votes in a category that stays (resetting them, or
 *   deleting a nomination), so phones fetch the voter's own votes again. Deleting a category or
 *   the show doesn't say so: there's nothing left to vote in.
 * - `votes`: a voter voted (or ranked) in the category. Only pages that show live counts get it,
 *   with the count (event-hub.ts), so a burst of votes makes no page fetch.
 *
 * They travel through Postgres: writes `NOTIFY` (`notifyShow`), and each server instance with open
 * pages `LISTEN`s (event-hub.ts) and streams them to the pages (`/api/shows/<code>/events`).
 */
const showEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("show"),
    votesRemoved: z.literal(true).optional(),
  }),
  z.object({ type: z.literal("votes"), categoryId: z.string() }),
]);
export type ShowEvent = z.infer<typeof showEventSchema>;

/**
 * An event as a page gets it. A `show` event for a voter's phone also has what the phone shows,
 * and a `votes` event the category's live count (`readLiveCount`, null if it's hidden), unless the
 * server couldn't read it (or it's gone), and the page fetches it instead.
 */
export type PageEvent =
  | ShowEvent
  | (Extract<ShowEvent, { type: "show" }> & { show: ActiveCategory })
  | (Extract<ShowEvent, { type: "votes" }> & { count: number | null });

/** The Postgres channel every show's events go through */
export const EVENTS_CHANNEL = "awardbro_events";

/** A notification's payload: the event and the show it's for */
const payloadSchema = z.object({ sessionId: z.string() }).and(showEventSchema);

/**
 * SQL that sends an event to the show's open pages, to select in a statement of the write's
 * transaction (such as the one taking the show's lock). Postgres delivers a notification only when
 * its transaction commits, so pages never hear of a write that was rolled back, and hear of writes
 * in the order they committed.
 */
export const notifyShow = (sessionId: string, event: ShowEvent) =>
  Prisma.sql`pg_notify(${EVENTS_CHANNEL}, ${JSON.stringify({ ...event, sessionId })})`;

/**
 * A show's version, which every host action moves on (`hostWrite` in award.ts), or undefined
 * once the show is deleted. A page's live stream says it first (event-stream.ts).
 */
export const showVersion = async (
  client: Pick<PrismaClient, "session">,
  sessionId: string,
) =>
  (
    await client.session.findUnique({
      where: { id: sessionId },
      select: { version: true },
    })
  )?.version;

/** Reads a notification's payload, or returns undefined for one that isn't a show event */
export const parseNotification = (payload: string | undefined) => {
  try {
    const parsed = payloadSchema.safeParse(JSON.parse(payload ?? ""));
    return parsed.success ? parsed.data : undefined;
  } catch {
    // Not JSON: not one of ours
    return undefined;
  }
};
