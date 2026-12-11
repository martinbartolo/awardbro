import "server-only";

import { Client } from "pg";

import { env } from "~/env";
import {
  type ActiveCategory,
  readActiveCategory,
} from "~/server/active-category";
import { db } from "~/server/db";
import {
  EVENTS_CHANNEL,
  type PageEvent,
  parseNotification,
} from "~/server/events";
import { readLiveCount } from "~/server/live-count";
import { createThrottle } from "~/server/throttle";

/** How often a category's `votes` event reaches its pages at most, during a burst of votes */
const VOTES_THROTTLE_MS = 500;
/** How long connecting to the database may take before the hub gives up */
const CONNECT_TIMEOUT_MS = 5_000;
/**
 * How often the hub checks its connection still works. A listening connection only receives, so a
 * connection dropped somewhere along the way (a proxy timing out) may never report an error.
 */
const HEALTH_CHECK_MS = 30_000;

/** Names the hub's connections in pg_stat_activity, so it shows how many instances listen */
const APPLICATION_NAME = "awardbro-events";

/**
 * The hub's connection string. Its name goes in the string, as a name in it would win over the
 * client's options. pg checks the server's certificate for `sslmode=require` (Neon's connection
 * strings) as for `verify-full`, and warns at every cold start that this will change: asking for
 * `verify-full` keeps that check and the logs quiet. With `uselibpqcompat`, pg gives those modes
 * libpq's meaning, so they stay as they are.
 */
export function listenerConnectionString(connectionString: string) {
  const url = new URL(connectionString);
  url.searchParams.set("application_name", APPLICATION_NAME);
  const mode = url.searchParams.get("sslmode");
  if (
    !url.searchParams.has("uselibpqcompat") &&
    (mode === "prefer" || mode === "require" || mode === "verify-ca")
  ) {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}

type Subscriber = {
  onEvent: (event: PageEvent) => void;
  /** The hub lost its connection to the database: the page should connect again */
  onClose: () => void;
  /** Whether it gets `votes` events, with the live count (see `subscribe`) */
  votes: boolean;
  /** Whether its `show` events carry what a voter's phone shows (see `subscribe`) */
  withShow: boolean;
};

/** What the hub reads to send pages with their events */
type Readers = {
  /** What a voter's phone shows (`readActiveCategory`), or null once the show is gone */
  readShow: (sessionId: string) => Promise<ActiveCategory | null>;
  /** A category's live count (`readLiveCount`): null if it's hidden, undefined if it's gone */
  readCount: (categoryId: string) => Promise<number | null | undefined>;
};

/**
 * Runs a task for a key one at a time. Calls while it runs make it run once more after it, so
 * every call is followed by a run that starts after it, and a burst of calls makes two runs.
 */
function createRerun() {
  /** Keys running, and whether they run again after */
  const running = new Map<string, boolean>();
  return (key: string, task: () => Promise<void>) => {
    const queued = running.has(key);
    running.set(key, true);
    if (queued) return;
    void (async () => {
      try {
        while (running.get(key)) {
          running.set(key, false);
          await task();
        }
      } catch (error) {
        console.error("A live event failed:", error);
      } finally {
        // Always, so the next call runs again
        running.delete(key);
      }
    })();
  };
}

/**
 * Passes live events (see events.ts) from the database to the pages open on this server instance.
 *
 * It holds one `LISTEN` connection while any page is subscribed, opened by the first and closed
 * when the last one leaves. It needs a direct connection (`DATABASE_DIRECT_URL`): Neon's pooler
 * can't `LISTEN`. If the connection drops, every subscriber is closed, so its page connects again
 * and fetches what it missed.
 *
 * Rather than each page fetching what changed, the hub reads it once and sends it to every page
 * here that shows it: one read per change per instance, however many pages.
 * - On a `show` event, what a voter's phone shows (`readShow`), to the phones (`withShow`).
 * - On a `votes` event, the category's live count (`readCount`), to the pages that show it. Each
 *   category's are throttled, so a burst of votes makes a read every 500 ms, and one more after
 *   it, rather than one per vote.
 *
 * Reads for a show (or a category) run one at a time, so pages get them in order, and events that
 * arrive during one are covered by a single read after it. If a read fails, pages get the plain
 * event and fetch.
 */
export function createEventHub(
  connectionString: string,
  { readShow, readCount }: Readers,
) {
  /** Subscribers by show */
  const shows = new Map<string, Set<Subscriber>>();
  const throttle = createThrottle(VOTES_THROTTLE_MS);
  const rerun = createRerun();
  let current: { client: Client; ready: Promise<void> } | null = null;

  /** Sends an event to the show's subscribers that `to` picks */
  const send = (
    sessionId: string,
    event: PageEvent,
    to: (subscriber: Subscriber) => boolean,
  ) => {
    for (const subscriber of shows.get(sessionId) ?? []) {
      if (!to(subscriber)) continue;
      try {
        subscriber.onEvent(event);
      } catch (error) {
        // One page's failure mustn't keep the event from the others
        console.error("Couldn't send a page its event:", error);
      }
    }
  };
  const some = (sessionId: string, to: (subscriber: Subscriber) => boolean) => {
    for (const subscriber of shows.get(sessionId) ?? []) {
      if (to(subscriber)) return true;
    }
    return false;
  };
  const wantsVotes = (subscriber: Subscriber) => subscriber.votes;
  const wantsShow = (subscriber: Subscriber) => subscriber.withShow;

  /** Shows whose phones are to hear that votes were removed, with their next show */
  const votesRemoved = new Set<string>();

  /** Sends a show's phones what they show, read after this `show` event */
  const pushShow = (sessionId: string, removed: boolean) => {
    if (removed) votesRemoved.add(sessionId);
    rerun(`show:${sessionId}`, async () => {
      const wasRemoved = votesRemoved.delete(sessionId);
      const show = await readShow(sessionId).catch((error: unknown) => {
        console.error("Couldn't read the show for its phones:", error);
        return null;
      });
      // Without it (a deleted show, or a failed read), phones fetch, as other pages do
      send(
        sessionId,
        {
          type: "show",
          ...(wasRemoved && { votesRemoved: true }),
          ...(show && { show }),
        },
        wantsShow,
      );
    });
  };

  /**
   * A count read while a host action committed (a reset) may be from before it, and reach pages
   * after the fresh count they fetched for it. So the hub notes when each show's last host action
   * came, on a clock that only goes up (`ticks`), even for a show with no page here (its page may
   * be coming back), and when it last lost its connection, which may have missed some. A read
   * compares them with the clock as it started. The notes go with the connection.
   */
  let ticks = 0;
  let lostAt = 0;
  const actedAt = new Map<string, number>();
  const overtaken = (sessionId: string, since: number) =>
    lostAt > since || (actedAt.get(sessionId) ?? 0) > since;

  /** Sends the pages that show a category's live count the count, read after this `votes` event */
  const pushCount = (sessionId: string, categoryId: string) => {
    rerun(`votes:${sessionId}:${categoryId}`, async () => {
      const started = ticks;
      let count = await readCount(categoryId).catch((error: unknown) => {
        console.error("Couldn't read the live count:", error);
        return undefined;
      });
      // Overtaken by a host action: pages fetch it, after that action
      if (overtaken(sessionId, started)) count = undefined;
      // Without it (a failed read, or a category that's gone), pages fetch
      send(
        sessionId,
        { type: "votes", categoryId, ...(count !== undefined && { count }) },
        wantsVotes,
      );
    });
  };

  const disconnect = () => {
    const client = current?.client;
    current = null;
    throttle.clear();
    // Host actions may come while nobody listens: a count read now can't tell it's current
    lostAt = ++ticks;
    actedAt.clear();
    void client?.end().catch(() => undefined);
  };

  /** Drops every subscriber, telling each the connection was lost */
  const closeAll = () => {
    const closed = [...shows.values()].flatMap(set => [...set]);
    shows.clear();
    for (const subscriber of closed) subscriber.onClose();
  };

  const connect = () => {
    if (current) return current.ready;

    const client = new Client({
      connectionString: listenerConnectionString(connectionString),
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
      keepAlive: true,
    });
    const ready = client
      .connect()
      .then(() => client.query(`LISTEN ${EVENTS_CHANNEL}`))
      .then(() => undefined);
    const connection = { client, ready };
    current = connection;

    let healthCheck: ReturnType<typeof setInterval> | undefined;
    const lost = () => {
      clearInterval(healthCheck);
      if (current !== connection) return;
      disconnect();
      closeAll();
    };
    client.on("error", lost);
    client.on("end", lost);
    ready.then(() => {
      // Lost as it opened
      if (current !== connection) return;
      healthCheck = setInterval(() => {
        // No answer in time counts as lost too
        const timeout = setTimeout(lost, CONNECT_TIMEOUT_MS);
        client.query("SELECT 1").then(() => clearTimeout(timeout), lost);
      }, HEALTH_CHECK_MS);
    }, lost);

    client.on("notification", message => {
      if (message.channel !== EVENTS_CHANNEL) return;
      const notification = parseNotification(message.payload);
      if (!notification) return;
      // Even a show nobody here is watching: a count read now may be for its page that left
      if (notification.type !== "votes")
        actedAt.set(notification.sessionId, ++ticks);
      // Every show's events come through one channel: skip those nobody here is watching
      if (!shows.has(notification.sessionId)) return;
      const { sessionId, ...event } = notification;
      if (event.type === "votes") {
        // Most instances in a big show hold only phones, which show no live counts
        if (!some(sessionId, wantsVotes)) return;
        const { categoryId } = event;
        throttle.run(`${sessionId}:${categoryId}`, () =>
          pushCount(sessionId, categoryId),
        );
        return;
      }
      // Phones get it once the show is read
      send(sessionId, event, subscriber => !subscriber.withShow);
      if (some(sessionId, wantsShow)) {
        pushShow(sessionId, !!event.votesRemoved);
      }
    });

    return ready;
  };

  const remove = (sessionId: string, subscriber: Subscriber) => {
    const set = shows.get(sessionId);
    if (!set?.delete(subscriber)) return false;
    if (set.size === 0) shows.delete(sessionId);
    return true;
  };

  return {
    /**
     * Starts passing a show's events to `onEvent`. Resolves once the hub is listening, so a page
     * that fetches after this can't miss a change. Returns the function that unsubscribes.
     *
     * Without `votes` (pages that show no live counts, such as voters' phones), it gets no
     * `votes` events. With `withShow` (voters' phones), `show` events carry what the phone shows.
     */
    async subscribe(
      sessionId: string,
      onEvent: Subscriber["onEvent"],
      onClose: Subscriber["onClose"],
      {
        votes = true,
        withShow = false,
      }: { votes?: boolean; withShow?: boolean } = {},
    ) {
      const subscriber = { onEvent, onClose, votes, withShow };
      // Added before connecting, so the connection stays open for it, and dropping the
      // connection as it opens drops this subscriber too
      let set = shows.get(sessionId);
      if (!set) shows.set(sessionId, (set = new Set()));
      set.add(subscriber);
      try {
        await connect();
      } catch (error) {
        remove(sessionId, subscriber);
        throw error;
      }
      if (!shows.get(sessionId)?.has(subscriber)) {
        throw new Error("Lost the connection");
      }
      return () => {
        if (remove(sessionId, subscriber) && shows.size === 0) disconnect();
      };
    },

    /** The number of pages subscribed on this instance */
    get size() {
      let size = 0;
      for (const set of shows.values()) size += set.size;
      return size;
    },

    /** Closes the connection and drops every subscriber, without telling them */
    close() {
      shows.clear();
      disconnect();
    },
  };
}

export type EventHub = ReturnType<typeof createEventHub>;

const globalForHub = globalThis as unknown as { eventHub?: EventHub };

/** This server instance's hub */
export const eventHub = () =>
  (globalForHub.eventHub ??= createEventHub(env.DATABASE_DIRECT_URL, {
    readShow: sessionId => readActiveCategory(db, { id: sessionId }),
    readCount: categoryId => readLiveCount(db, categoryId),
  }));
