import {
  hashKey,
  type QueryClient,
  type QueryFilters,
  type QueryKey,
  replaceEqualDeep,
} from "@tanstack/react-query";
import { type inferRouterOutputs } from "@trpc/server";
import { type TRPCOptionsProxy } from "@trpc/tanstack-react-query";
import SuperJSON, { type SuperJSONResult } from "superjson";

import { type AppRouter } from "~/server/api/root";

type Outputs = inferRouterOutputs<AppRouter>["award"];
/** The queries with the show's version: every show page holds one of them */
type ShowData = Outputs["getSession"] | Outputs["getActiveCategory"];

/** How often a page fetches the show while it can't get live events */
export const FALLBACK_REFETCH_MS = 30_000;
/** Connecting again after the browser gave up on the stream: 10–20 s, at random */
const RECONNECT_MS = 10_000;
/** After this many failed connections in a row (a deleted show), the page stops trying */
const MAX_RECONNECTS = 5;
/** Phones spread their fetches after a host action over this long, at random */
const SPREAD_MS = 1_000;
/** A tab hidden this long closes its stream until it's shown again */
const HIDDEN_CLOSE_MS = 60_000;
/**
 * A stream that has sent nothing for this long has died without saying so (a phone that changed
 * networks, or was locked): the server sends a `ping` every 20 s (`HEARTBEAT_MS` in
 * event-stream.ts)
 */
const SILENT_MS = 45_000;
/**
 * A stream that opens without saying the show's version this soon is from a server that doesn't
 * (an older deployment, after a rollback), so the page fetches everything, as such pages did
 */
const VERSION_WAIT_MS = 3_000;

/**
 * Keeps a page's queries for a show up to date from the show's live events
 * (`/api/shows/<code>/events`, see "Live updates" in docs/architecture.md):
 *
 * - On a `show` event, the page fetches all its queries for the show again: the show, live counts
 *   and the voter's own votes. A voter's phone (`crowd`) gets what it shows in the event instead,
 *   and fetches nothing, unless the host's action removed votes (then it fetches its own).
 * - When the stream opens or reopens, its first event says the show's version. If the page's
 *   show is from another version, it missed a change while it wasn't listening, and fetches
 *   everything; otherwise only the live counts (votes don't change the version). Straight after
 *   the page loads, it's almost always up to date.
 * - With `liveCounts` (the big screen and the run view), a `votes` event carries that category's
 *   live count, which the page shows without fetching (unless the event has none). Without it, the
 *   server leaves `votes` events out.
 * - With `crowd` (voters' phones, one of many identical pages), fetches after a host action are
 *   spread over a second, so a room full of phones doesn't fetch at once.
 * - While the stream isn't open, the page fetches the show every 30 s instead (if it's visible).
 *   An open stream that has sent nothing for 45 s, not even its 20 s ping, has died without saying
 *   so (a phone that changed networks or was locked): the page connects again.
 * - A tab hidden for a minute closes its stream, so the server can stop listening to the
 *   database, and connects again when it's shown (fetching what changed meanwhile), even if a
 *   locked phone froze the page before it closed it.
 * - While one of the page's own actions is on its way, the query it changed is fetched once it
 *   has settled, so a fetch never undoes what the page already shows (see optimistic.ts).
 *
 * `EventSource` connects again by itself when a stream ends. If it gives up for good (an error
 * status), this connects again after a while, up to 5 times in a row (a deleted show stays
 * deleted). Returns the function that stops listening.
 */
export function connectShowEvents({
  code,
  trpc,
  queryClient,
  liveCounts,
  crowd = false,
  EventSourceImpl = EventSource,
}: {
  code: string;
  trpc: TRPCOptionsProxy<AppRouter>;
  queryClient: QueryClient;
  liveCounts: boolean;
  crowd?: boolean;
  EventSourceImpl?: typeof EventSource;
}) {
  let stopped = false;

  // While one of the page's own actions is on its way (a step, a vote), fetching the query it
  // changed could bring back the data from before it, and undo what the page already shows. So
  // that query (named in the action's `meta.holds`, see optimistic.ts) is fetched once the action
  // has settled. Every other query is fetched straight away.
  /** Held queries, and when their event arrived */
  const waiting = new Map<string, number>();
  const heldQueries = () =>
    new Set(
      queryClient
        .getMutationCache()
        .findAll({ status: "pending" })
        .flatMap(mutation => {
          const holds = mutation.options.meta?.holds;
          return holds ? [hashKey(holds as QueryKey)] : [];
        }),
    );
  const fetchAgain = (filter: QueryFilters) => {
    if (stopped) return;
    const held = heldQueries();
    void queryClient.invalidateQueries({
      ...filter,
      predicate: query => {
        if (!held.has(query.queryHash)) return true;
        if (!waiting.has(query.queryHash)) {
          waiting.set(query.queryHash, Date.now());
        }
        return false;
      },
    });
  };
  const stopWaiting = queryClient.getMutationCache().subscribe(() => {
    if (!waiting.size || stopped) return;
    const held = heldQueries();
    for (const [hash, heldAt] of waiting) {
      if (held.has(hash)) continue;
      waiting.delete(hash);
      const query = queryClient.getQueryCache().get(hash);
      // The action fetched it as it settled, after the change it was held for: that will do
      if (
        !query ||
        (query.state.dataUpdatedAt > heldAt && !query.state.isInvalidated)
      ) {
        continue;
      }
      void queryClient.invalidateQueries({
        predicate: q => q.queryHash === hash,
      });
    }
  });

  /**
   * Whether every query of this show the page shows is of this version (and it shows one). Not
   * ones it no longer shows (another show opened earlier in the tab): they aren't fetched again.
   */
  const holdsVersion = (version: number) => {
    const shows = [
      ...queryClient.getQueriesData<ShowData>({
        ...trpc.award.getSession.queryFilter({ code }),
        type: "active",
      }),
      ...queryClient.getQueriesData<ShowData>({
        ...trpc.award.getActiveCategory.queryFilter({ code }),
        type: "active",
      }),
    ].map(([, data]) => data);
    return shows.length > 0 && shows.every(data => data?.version === version);
  };

  const liveCountQueries = trpc.award.getLiveCount.queryFilter();
  /** Everything a page fetches from the show */
  const showQueries = [
    trpc.award.getSession.queryFilter(),
    trpc.award.getActiveCategory.queryFilter(),
    liveCountQueries,
    trpc.award.getMyVotes.queryFilter(),
  ];

  const refetchShow = () => showQueries.forEach(fetchAgain);

  /**
   * Shows the live count a `votes` event carries (null once it's hidden), in the page's query for
   * it (if it shows that category's), or fetches it if the event has none. A fetch of it still on
   * its way may have started before the vote was saved, so it's cancelled: the event is newer.
   */
  const takeCount = async (categoryId: string, count: unknown) => {
    const filter = trpc.award.getLiveCount.queryFilter({ categoryId });
    if (typeof count !== "number" && count !== null) {
      fetchAgain(filter);
      return;
    }
    if (!queryClient.getQueryCache().find({ ...filter, exact: true })) return;
    await queryClient.cancelQueries({ ...filter, exact: true });
    if (!stopped) queryClient.setQueryData(filter.queryKey, { count });
  };

  /** Fetches after a host action, spread out on a phone */
  const afterHostAction = (fetch: () => void) => {
    if (crowd) setTimeout(fetch, Math.random() * SPREAD_MS);
    else fetch();
  };

  const phoneShow = trpc.award.getActiveCategory.queryKey({ code });
  /**
   * Puts the show a phone's `show` event carries (in SuperJSON) in the page. Its query keeps a
   * later show it already holds (`keepLaterShow`), whether it came in an event or a fetch. False if
   * the page should fetch it instead: the event has none, or the page's own action on it is on its
   * way (see optimistic.ts).
   */
  const takeShow = (sent: unknown) => {
    if (sent === undefined || heldQueries().has(hashKey(phoneShow))) {
      return false;
    }
    queryClient.setQueryData(
      phoneShow,
      SuperJSON.deserialize<Outputs["getActiveCategory"]>(
        sent as SuperJSONResult,
      ),
    );
    return true;
  };

  const params = new URLSearchParams();
  if (!liveCounts) params.set("votes", "0");
  if (crowd) params.set("show", "1");
  const url = `/api/shows/${encodeURIComponent(code)}/events${params.size ? `?${params}` : ""}`;
  let source: EventSource | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let versionWait: ReturnType<typeof setTimeout> | undefined;

  /**
   * When the stream last sent anything, and whether it pings (a server from before pings, after
   * a rollback, sends them as comments, which the page can't see)
   */
  let heard = 0;
  let pings = false;
  const hear = () => {
    heard = Date.now();
  };

  const connect = () => {
    source = new EventSourceImpl(url);
    hear();
    pings = false;
    source.addEventListener("ping", () => (pings = true));
    for (const type of ["open", "ping", "version", "show", "votes"]) {
      source.addEventListener(type, hear);
    }
    // Changes made while the page wasn't listening (before it connected, or between streams):
    // the stream's first event says the show's version (null if the server couldn't read it)
    source.addEventListener("open", () => {
      failures = 0;
      clearTimeout(versionWait);
      versionWait = setTimeout(refetchShow, VERSION_WAIT_MS);
    });
    source.addEventListener("version", event => {
      clearTimeout(versionWait);
      const { version } = eventData(event);
      if (typeof version !== "number" || !holdsVersion(version)) {
        refetchShow();
        return;
      }
      for (const filter of showQueries) {
        // Votes may have come in meanwhile. Nothing else changed, but a fetch the page shows may
        // have failed while the stream was down: the show's (the fallback's, so the page still
        // says it lost touch), or the voter's own votes (which change only from this device: a
        // vote whose answer was lost while the phone was offline)
        const missed =
          (liveCounts && filter === liveCountQueries) ||
          queryClient
            .getQueryCache()
            .findAll({ ...filter, type: "active" })
            .some(q => q.state.isInvalidated || q.state.status === "error");
        if (missed) fetchAgain(filter);
      }
    });
    source.addEventListener("show", event => {
      const { show, votesRemoved } = eventData(event);
      if (!takeShow(show)) {
        afterHostAction(refetchShow);
      } else if (votesRemoved === true) {
        afterHostAction(() => fetchAgain(trpc.award.getMyVotes.queryFilter()));
      }
    });
    source.addEventListener("votes", event => {
      const { categoryId, count } = eventData(event);
      if (typeof categoryId === "string") void takeCount(categoryId, count);
    });
    source.addEventListener("error", () => {
      if (source?.readyState !== EventSourceImpl.CLOSED || stopped) return;
      source.close();
      if (++failures > MAX_RECONNECTS) return;
      retry = setTimeout(connect, RECONNECT_MS * (1 + Math.random()));
    });
  };
  connect();

  const page = typeof document === "undefined" ? undefined : document;
  const isHidden = () => page?.hidden ?? false;

  // While the page is shown: without a stream, it fetches the show now and then; with one that
  // has gone silent, it connects again
  const fallback = setInterval(() => {
    if (isHidden()) return;
    if (source?.readyState !== EventSourceImpl.OPEN) refetchShow();
    else if (silent()) reconnect();
  }, FALLBACK_REFETCH_MS);

  // A stream keeps the server listening to the database, so it can't sleep. A tab hidden for a
  // while (left open in the background, a locked phone) closes its stream, and connects again
  // when it's shown: the stream's first event says whether it missed anything. A quick switch
  // away and back keeps it, unless the stream went silent meanwhile. A locked phone freezes the
  // page, so the close may not have run by the time it's shown again: the time it was hidden
  // decides, not the timer.
  let hiding: ReturnType<typeof setTimeout> | undefined;
  let hiddenAt: number | undefined;
  const pause = () => {
    clearTimeout(retry);
    clearTimeout(versionWait);
    source?.close();
  };
  /** Closes the stream and opens a new one, unless the page has given up (a deleted show) */
  const reconnect = () => {
    pause();
    if (failures <= MAX_RECONNECTS) connect();
  };
  /** An open stream that pings has sent nothing for a while: it died without saying so */
  const silent = () =>
    pings &&
    source?.readyState === EventSourceImpl.OPEN &&
    Date.now() - heard >= SILENT_MS;
  const onVisibilityChange = () => {
    clearTimeout(hiding);
    if (isHidden()) {
      hiddenAt = Date.now();
      hiding = setTimeout(pause, HIDDEN_CLOSE_MS);
      return;
    }
    const away =
      hiddenAt !== undefined && Date.now() - hiddenAt >= HIDDEN_CLOSE_MS;
    hiddenAt = undefined;
    if (away || silent()) reconnect();
  };
  page?.addEventListener("visibilitychange", onVisibilityChange);
  onVisibilityChange();

  return () => {
    stopped = true;
    stopWaiting();
    clearTimeout(retry);
    clearTimeout(versionWait);
    clearTimeout(hiding);
    clearInterval(fallback);
    page?.removeEventListener("visibilitychange", onVisibilityChange);
    source?.close();
  };
}

/** An event's JSON data, or nothing if it has none */
const eventData = (event: Event): Record<string, unknown> => {
  try {
    const data: unknown = JSON.parse((event as MessageEvent<string>).data);
    return typeof data === "object" && data !== null
      ? (data as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

/**
 * The structural sharing of a phone's show query: it keeps the show it holds over an older one,
 * so neither a fetch that answers late nor a late event can take the phone back a step. Every
 * host action moves the show's version on. A show without one (from a server before versions,
 * after a rollback) always replaces it, or the phone would never move on.
 */
export const keepLaterShow = (held: unknown, next: unknown) => {
  const version = (data: unknown) =>
    (data as Partial<ShowData> | undefined)?.version;
  const [before, after] = [version(held), version(next)];
  return typeof before === "number" &&
    typeof after === "number" &&
    before > after
    ? held
    : replaceEqualDeep(held, next);
};
