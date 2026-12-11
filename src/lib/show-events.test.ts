import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { createTRPCClient } from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import SuperJSON from "superjson";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type AppRouter } from "~/server/api/root";

import { optimistic } from "./optimistic";
import { connectShowEvents, keepLaterShow } from "./show-events";

/** Stands in for the browser's EventSource: the test sends its events */
class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static opened: FakeEventSource[] = [];

  readyState = FakeEventSource.CONNECTING;
  private listeners = new Map<string, ((event: Event) => void)[]>();

  constructor(readonly url: string) {
    FakeEventSource.opened.push(this);
  }

  addEventListener(type: string, listener: (event: Event) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close() {
    this.readyState = FakeEventSource.CLOSED;
  }

  emit(type: string, data?: unknown) {
    if (type === "open") this.readyState = FakeEventSource.OPEN;
    const event = new MessageEvent(type, {
      data: data === undefined ? undefined : JSON.stringify(data),
    });
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

const queryClient = new QueryClient();
const trpc = createTRPCOptionsProxy<AppRouter>({
  client: createTRPCClient<AppRouter>({ links: [] }),
  queryClient,
});

/** The page's cached queries, by name */
const queries = {
  show: trpc.award.getSession.queryKey({ code: "K7QF", bigScreen: true }),
  // The vote page's
  activeCategory: trpc.award.getActiveCategory.queryKey({ code: "K7QF" }),
  // The live counts of categories a and b
  countA: trpc.award.getLiveCount.queryKey({ categoryId: "a" }),
  countB: trpc.award.getLiveCount.queryKey({ categoryId: "b" }),
  myVotes: trpc.award.getMyVotes.queryKey({ categoryId: "a" }),
  // The homepage's room code lookup, which no event is about
  findShow: trpc.award.findShow.queryKey({ code: "K7QF" }),
};

/** The names of the queries an event marked for fetching again */
const invalidated = () =>
  Object.entries(queries)
    .filter(([, key]) => queryClient.getQueryState(key)?.isInvalidated)
    .map(([name]) => name)
    .sort();

/** The show's version in the cached show queries */
const VERSION = 7;

/** Caches every query afresh, none of them marked for fetching again */
const resetCache = () => {
  queryClient.clear();
  // As the vote page's query has it
  queryClient.setQueryDefaults(queries.activeCategory, {
    structuralSharing: keepLaterShow,
  });
  // What's cached doesn't matter, only which queries an event marks for fetching again, and the
  // version of the show queries
  for (const key of Object.values(queries)) {
    queryClient.setQueryData([...key], { version: VERSION });
  }
  // The page shows its show (an observer, as a mounted component has), so its version counts
  for (const key of [queries.show, queries.activeCategory]) {
    show([...key]);
  }
};

/** Watches a query as a mounted component does, without ever answering a fetch */
const show = (queryKey: readonly unknown[]) =>
  new QueryObserver(queryClient, {
    queryKey,
    queryFn: () => new Promise(() => undefined),
    staleTime: Infinity,
  }).subscribe(() => undefined);

/** Marks a cached query's last fetch as failed, keeping its data */
const failed = (queryKey: readonly unknown[]) =>
  queryClient
    .getQueryCache()
    .find({ queryKey: [...queryKey], exact: true })
    ?.setState({ status: "error", error: new Error("Offline") });

/** Lets time pass on a live stream, which the server pings every 20 s */
const alive = (ms: number) => {
  for (let left = ms; left > 0; left -= 20_000) {
    vi.advanceTimersByTime(Math.min(left, 20_000));
    stream().emit("ping", {});
  }
};

let stops: (() => void)[] = [];

/** Connects as the big screen or run view (`liveCounts`), or as a voter's phone (`crowd`) */
const connect = (liveCounts: boolean) => {
  const stop = connectShowEvents({
    code: "K7QF",
    trpc,
    queryClient,
    liveCounts,
    crowd: !liveCounts,
    EventSourceImpl: FakeEventSource as unknown as typeof EventSource,
  });
  stops.push(stop);
  return stop;
};

/** The most recent stream */
const stream = () => FakeEventSource.opened.at(-1)!;

const WHOLE_SHOW = ["activeCategory", "countA", "countB", "myVotes", "show"];

beforeEach(() => {
  vi.useFakeTimers();
  FakeEventSource.opened = [];
  resetCache();
});

afterEach(() => {
  stops.forEach(stop => stop());
  stops = [];
  vi.useRealTimers();
});

describe("connectShowEvents", () => {
  it("listens to all the show's events on a page with live counts", () => {
    connect(true);

    expect(stream().url).toBe("/api/shows/K7QF/events");
  });

  it("asks for no votes events, and for the show in show events, on a voter's phone", () => {
    connect(false);

    expect(stream().url).toBe("/api/shows/K7QF/events?votes=0&show=1");
  });

  it("fetches the whole show again straight away on a host action", () => {
    connect(true);

    stream().emit("show", {});

    expect(invalidated()).toEqual(WHOLE_SHOW);
  });

  describe("when the stream opens", () => {
    it("fetches nothing on a phone that holds the show's version", () => {
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });
      vi.advanceTimersByTime(60_000);

      expect(invalidated()).toEqual([]);
    });

    it("fetches only the live counts on a page that holds the show's version", () => {
      connect(true);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual(["countA", "countB"]);
    });

    it.each([true, false])(
      "fetches the whole show once the show has moved on (live counts: %s)",
      liveCounts => {
        connect(liveCounts);

        stream().emit("open");
        stream().emit("version", { version: VERSION + 1 });

        expect(invalidated()).toEqual(WHOLE_SHOW);
      },
    );

    it("fetches the whole show when one of its show queries is from another version", () => {
      queryClient.setQueryData([...queries.show], {
        version: VERSION - 1,
      });
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual(WHOLE_SHOW);
    });

    it("fetches the whole show when the page holds no show yet", () => {
      queryClient.removeQueries({ queryKey: [...queries.show] });
      queryClient.removeQueries({ queryKey: [...queries.activeCategory] });
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual(["countA", "countB", "myVotes"]);
    });

    it("ignores a show the page no longer shows, such as another show opened earlier", () => {
      const other = trpc.award.getSession.queryKey({ code: "WXYZ" });
      queryClient.setQueryData([...other], { version: VERSION - 3 });
      const earlier = trpc.award.getSession.queryKey({ code: "K7QF" });
      queryClient.setQueryData([...earlier], { version: VERSION - 1 });
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual([]);
    });

    it("fetches the voter's own votes again if their last fetch failed", () => {
      stops.push(show([...queries.myVotes]));
      failed(queries.myVotes);
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual(["myVotes"]);
    });

    it("doesn't fetch a failed query the page no longer shows (another category's votes)", () => {
      failed(queries.myVotes);
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual([]);
    });

    it("fetches the show again if a fetch of it failed while the stream was down, so the page says when it loses touch again", () => {
      // The fallback's fetch failed: the page still shows the last show it had
      failed(queries.activeCategory);
      connect(false);

      stream().emit("open");
      stream().emit("version", { version: VERSION });

      expect(invalidated()).toEqual(["activeCategory"]);
    });

    it("fetches the whole show when the stream doesn't say the version (an older server)", () => {
      connect(false);

      stream().emit("open");
      vi.advanceTimersByTime(2_900);
      expect(invalidated()).toEqual([]);
      vi.advanceTimersByTime(100);

      expect(invalidated()).toEqual(WHOLE_SHOW);
    });

    it.each([null, "seven"])(
      "fetches the whole show when the stream can't say the version (%s)",
      version => {
        connect(false);

        stream().emit("open");
        stream().emit("version", { version });

        expect(invalidated()).toEqual(WHOLE_SHOW);
      },
    );
  });

  it("spreads a phone's fetch after a host action over a second, when the event has no show", () => {
    connect(false);

    stream().emit("show", {});
    expect(invalidated()).toEqual([]);

    vi.advanceTimersByTime(1_000);
    expect(invalidated()).toEqual(WHOLE_SHOW);
  });

  describe("a phone given the show in the event", () => {
    /** What the vote page shows, as the server sends it */
    const phoneShow = (version: number) => ({
      name: "Office Awards",
      version,
      category: null,
    });
    const showEvent = (version: number, extra = {}) =>
      stream().emit("show", {
        show: SuperJSON.serialize(phoneShow(version)),
        ...extra,
      });

    it("shows it, and fetches nothing", () => {
      connect(false);

      showEvent(VERSION + 1);
      vi.advanceTimersByTime(1_000);

      expect(queryClient.getQueryData(queries.activeCategory)).toEqual(
        phoneShow(VERSION + 1),
      );
      expect(invalidated()).toEqual([]);
    });

    it("keeps a later show it already holds", () => {
      queryClient.setQueryData(queries.activeCategory, phoneShow(VERSION + 2));
      connect(false);

      showEvent(VERSION + 1);
      vi.advanceTimersByTime(1_000);

      expect(queryClient.getQueryData(queries.activeCategory)).toEqual(
        phoneShow(VERSION + 2),
      );
      expect(invalidated()).toEqual([]);
    });

    it("fetches the voter's own votes again, spread out, when the host removed votes", () => {
      connect(false);

      showEvent(VERSION + 1, { votesRemoved: true });
      expect(invalidated()).toEqual([]);

      vi.advanceTimersByTime(1_000);
      expect(invalidated()).toEqual(["myVotes"]);
    });

    it("fetches the voter's own votes once their vote settles, when the host removed votes meanwhile", async () => {
      connect(false);
      // A vote on its way, which keeps its change without fetching once the server takes it
      let finish!: () => void;
      const done = new Promise<void>(resolve => (finish = resolve));
      const vote = queryClient
        .getMutationCache()
        .build(queryClient, {
          ...optimistic<string, unknown, Error>({
            queryClient,
            queryKey: [...queries.myVotes],
            change: (_before, nominationId) => [{ nominationId, rank: null }],
            refetch: false,
            onError: () => undefined,
          }),
          mutationFn: () => done,
        })
        .execute("dune");
      await vi.advanceTimersByTimeAsync(10);

      // The host resets the votes: the server may have taken the vote before the reset
      showEvent(VERSION + 1, { votesRemoved: true });
      await vi.advanceTimersByTimeAsync(1_000);
      expect(invalidated()).toEqual([]);

      finish();
      await vote;
      expect(invalidated()).toEqual(["myVotes"]);
    });

    it("takes a show without a version, from a server before versions (after a rollback)", () => {
      connect(false);
      const { name, category } = phoneShow(VERSION + 1);
      const unversioned = { name, category };

      queryClient.setQueryData([...queries.activeCategory], unversioned);

      expect(queryClient.getQueryData(queries.activeCategory)).toEqual(
        unversioned,
      );
    });

    it("keeps it when a fetch from before it answers after it", async () => {
      connect(false);
      let answer!: (show: ReturnType<typeof phoneShow>) => void;
      const fetching = queryClient.fetchQuery({
        queryKey: queries.activeCategory,
        queryFn: () => new Promise(resolve => (answer = resolve)),
      });

      showEvent(VERSION + 2);
      answer(phoneShow(VERSION + 1));
      await fetching;

      expect(queryClient.getQueryData(queries.activeCategory)).toEqual(
        phoneShow(VERSION + 2),
      );
      expect(invalidated()).toEqual([]);
    });
  });

  describe("on a votes event", () => {
    it("shows the live count it carries, and fetches nothing", async () => {
      connect(true);

      stream().emit("votes", { categoryId: "a", count: 5 });
      await vi.advanceTimersByTimeAsync(0);

      expect(queryClient.getQueryData(queries.countA)).toEqual({ count: 5 });
      expect(queryClient.getQueryData(queries.countB)).toEqual({
        version: VERSION,
      });
      expect(invalidated()).toEqual([]);
    });

    it("shows a count that's now hidden (after the reveal) without fetching it", async () => {
      connect(true);

      stream().emit("votes", { categoryId: "a", count: null });
      await vi.advanceTimersByTimeAsync(0);

      expect(queryClient.getQueryData(queries.countA)).toEqual({ count: null });
      expect(invalidated()).toEqual([]);
    });

    it("keeps no count for a category the page doesn't show", async () => {
      connect(true);

      stream().emit("votes", { categoryId: "c", count: 5 });
      await vi.advanceTimersByTimeAsync(0);

      const countC = trpc.award.getLiveCount.queryKey({ categoryId: "c" });
      expect(queryClient.getQueryData(countC)).toBeUndefined();
    });

    it("fetches only the category's live count again without one (an older server)", () => {
      connect(true);

      stream().emit("votes", { categoryId: "a" });

      expect(invalidated()).toEqual(["countA"]);
    });

    it("cancels a fetch of it on its way, which may have started before the vote", async () => {
      connect(true);
      let answer!: (live: { count: number }) => void;
      const fetching = queryClient
        .fetchQuery({
          queryKey: queries.countA,
          queryFn: () => new Promise(resolve => (answer = resolve)),
          staleTime: 0,
        })
        .catch(() => undefined);

      stream().emit("votes", { categoryId: "a", count: 5 });
      await vi.advanceTimersByTimeAsync(0);
      answer({ count: 4 });
      await fetching;

      expect(queryClient.getQueryData(queries.countA)).toEqual({ count: 5 });
      expect(invalidated()).toEqual([]);
    });
  });

  it("fetches nothing on a votes event without a category", () => {
    connect(true);

    stream().emit("votes", {});

    expect(invalidated()).toEqual([]);
  });

  describe("while the page's own action is on its way", () => {
    /** Starts an action that changed `holds` straight away, and settles when the returned function is called */
    const startAction = (holds: readonly unknown[]) => {
      let finish!: () => void;
      const done = new Promise<void>(resolve => (finish = resolve));
      const action = queryClient
        .getMutationCache()
        .build(queryClient, { mutationFn: () => done, meta: { holds } })
        .execute(undefined);
      return async () => {
        finish();
        await action;
      };
    };

    it("fetches the query it changed only once it settles", async () => {
      connect(true);
      const finish = startAction(queries.show);
      await vi.advanceTimersByTimeAsync(0);

      stream().emit("show", {});
      // Everything else straight away
      expect(invalidated()).toEqual([
        "activeCategory",
        "countA",
        "countB",
        "myVotes",
      ]);

      await finish();
      expect(invalidated()).toEqual(WHOLE_SHOW);
    });

    it("fetches the others straight away, so a slow vote doesn't hold up the host's next step", async () => {
      connect(false);
      startAction(queries.myVotes);
      await vi.advanceTimersByTimeAsync(0);

      stream().emit("show", {});
      await vi.advanceTimersByTimeAsync(1_000);

      expect(invalidated()).toEqual([
        "activeCategory",
        "countA",
        "countB",
        "show",
      ]);
    });

    it("doesn't fetch it again if the action already did, after the event", async () => {
      connect(true);
      const finish = startAction(queries.show);
      await vi.advanceTimersByTimeAsync(0);
      stream().emit("show", {});

      // The action fetches what the server has as it settles
      await vi.advanceTimersByTimeAsync(10);
      queryClient.setQueryData([...queries.show], { fetched: true });
      await finish();

      expect(invalidated()).not.toContain("show");
    });

    it("holds a live count it changed until the action settles", async () => {
      connect(true);
      const finish = startAction(queries.countB);
      await vi.advanceTimersByTimeAsync(0);

      stream().emit("votes", { categoryId: "b" });
      expect(invalidated()).toEqual([]);

      await finish();
      expect(invalidated()).toEqual(["countB"]);
    });
  });

  describe("the fallback", () => {
    it("fetches nothing while the stream is open", () => {
      connect(true);
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      resetCache();

      vi.advanceTimersByTime(60_000);

      expect(invalidated()).toEqual([]);
    });

    it("fetches the show every 30 seconds while the stream isn't open", () => {
      connect(true);

      vi.advanceTimersByTime(29_000);
      expect(invalidated()).toEqual([]);
      vi.advanceTimersByTime(1_000);
      expect(invalidated()).toEqual(WHOLE_SHOW);
    });

    it("keeps a stream the server pings", () => {
      connect(true);
      stream().emit("open");

      alive(10 * 60_000);

      expect(FakeEventSource.opened).toHaveLength(1);
    });

    it("connects again when the stream goes silent (it died without saying so), and fetches only if the show changed", () => {
      connect(false);
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      resetCache();
      const dead = stream();
      alive(20_000);

      // Checked every 30 s: silent for 45 s by the check at 90 s
      vi.advanceTimersByTime(70_000);

      expect(dead.readyState).toBe(FakeEventSource.CLOSED);
      expect(FakeEventSource.opened).toHaveLength(2);
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      expect(invalidated()).toEqual([]);
    });

    it("keeps a quiet stream from a server that doesn't send ping events (after a rollback)", () => {
      connect(true);
      stream().emit("open");

      vi.advanceTimersByTime(10 * 60_000);

      expect(FakeEventSource.opened).toHaveLength(1);
    });
  });

  describe("in a hidden tab", () => {
    /** Stands in for the page's document: the test hides and shows it */
    let page: EventTarget & { hidden: boolean };
    const setHidden = (hidden: boolean) => {
      page.hidden = hidden;
      page.dispatchEvent(new Event("visibilitychange"));
    };

    beforeEach(() => {
      page = Object.assign(new EventTarget(), { hidden: false });
      vi.stubGlobal("document", page);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("keeps the stream through a quick switch away and back", () => {
      connect(true);
      stream().emit("open");

      setHidden(true);
      alive(59_000);
      setHidden(false);
      alive(60_000);

      expect(stream().readyState).toBe(FakeEventSource.OPEN);
      expect(FakeEventSource.opened).toHaveLength(1);
    });

    it("closes the stream after a minute hidden, and fetches nothing meanwhile", () => {
      connect(true);
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      resetCache();

      setHidden(true);
      vi.advanceTimersByTime(60_000);
      expect(stream().readyState).toBe(FakeEventSource.CLOSED);

      vi.advanceTimersByTime(10 * 60_000);
      expect(FakeEventSource.opened).toHaveLength(1);
      expect(invalidated()).toEqual([]);
    });

    it("connects again when shown, and fetches the whole show once open if it changed", () => {
      connect(false);
      setHidden(true);
      vi.advanceTimersByTime(60_000);

      setHidden(false);

      expect(FakeEventSource.opened).toHaveLength(2);
      expect(stream().url).toBe("/api/shows/K7QF/events?votes=0&show=1");
      expect(invalidated()).toEqual([]);
      stream().emit("open");
      stream().emit("version", { version: VERSION + 1 });
      expect(invalidated()).toEqual(WHOLE_SHOW);
    });

    it("connects again when shown after a minute, even if the page was frozen and didn't close it (a locked phone)", () => {
      connect(false);
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      resetCache();
      const frozen = stream();

      setHidden(true);
      // The phone is locked: time passes, but no timer runs
      vi.setSystemTime(Date.now() + 3 * 60_000);
      setHidden(false);

      expect(frozen.readyState).toBe(FakeEventSource.CLOSED);
      expect(FakeEventSource.opened).toHaveLength(2);
      // The new stream's version says whether it missed anything
      stream().emit("open");
      stream().emit("version", { version: VERSION });
      expect(invalidated()).toEqual([]);
    });

    it("connects again when shown after a short lock if the stream went silent", () => {
      connect(false);
      stream().emit("open");
      alive(40_000);
      // The phone is locked: the stream died, and no timer runs
      vi.advanceTimersByTime(10_000);
      setHidden(true);
      vi.setSystemTime(Date.now() + 40_000);
      setHidden(false);

      expect(FakeEventSource.opened).toHaveLength(2);
    });

    it("waits out its reconnect delay when shown after a quick switch", () => {
      connect(false);
      stream().emit("open");
      alive(20_000);
      stream().readyState = FakeEventSource.CLOSED;
      stream().emit("error");

      setHidden(true);
      vi.advanceTimersByTime(5_000);
      vi.setSystemTime(Date.now() + 50_000);
      setHidden(false);

      expect(FakeEventSource.opened).toHaveLength(1);
      vi.advanceTimersByTime(20_000);
      expect(FakeEventSource.opened).toHaveLength(2);
    });

    it("doesn't connect again when shown after giving up (a deleted show)", () => {
      connect(true);
      for (let attempt = 0; attempt < 10; attempt++) {
        stream().readyState = FakeEventSource.CLOSED;
        stream().emit("error");
        vi.advanceTimersByTime(20_000);
      }
      expect(FakeEventSource.opened).toHaveLength(6);

      setHidden(true);
      vi.advanceTimersByTime(60_000);
      setHidden(false);

      expect(FakeEventSource.opened).toHaveLength(6);
    });

    it("drops a pending reconnect once it has closed the stream", () => {
      connect(true);
      setHidden(true);
      vi.advanceTimersByTime(50_000);
      // The browser gives up; the page would connect again in 10–20 s
      stream().readyState = FakeEventSource.CLOSED;
      stream().emit("error");

      vi.advanceTimersByTime(10 * 60_000);
      expect(FakeEventSource.opened).toHaveLength(1);

      setHidden(false);
      expect(FakeEventSource.opened).toHaveLength(2);
    });

    it("closes the stream of a page opened in a hidden tab after a minute", () => {
      page.hidden = true;
      connect(true);

      vi.advanceTimersByTime(60_000);

      expect(stream().readyState).toBe(FakeEventSource.CLOSED);
    });

    it("stops watching the tab once stopped", () => {
      const stop = connect(true);
      setHidden(true);
      vi.advanceTimersByTime(60_000);

      stop();
      setHidden(false);

      expect(FakeEventSource.opened).toHaveLength(1);
    });
  });

  describe("when the stream fails", () => {
    it("leaves reconnecting to the browser while it is trying", () => {
      connect(true);

      // EventSource reports an error, then connects again by itself
      stream().emit("error");
      vi.advanceTimersByTime(60_000);

      expect(FakeEventSource.opened).toHaveLength(1);
    });

    it("connects again after a while once the browser has given up", () => {
      connect(true);
      const first = stream();

      first.readyState = FakeEventSource.CLOSED;
      first.emit("error");
      vi.advanceTimersByTime(20_000);

      expect(FakeEventSource.opened).toHaveLength(2);
      expect(first.readyState).toBe(FakeEventSource.CLOSED);
    });

    it("gives up after 5 failed connections in a row", () => {
      connect(true);

      for (let attempt = 0; attempt < 10; attempt++) {
        stream().readyState = FakeEventSource.CLOSED;
        stream().emit("error");
        vi.advanceTimersByTime(20_000);
      }

      // The first, then 5 more
      expect(FakeEventSource.opened).toHaveLength(6);
    });

    it("stops listening, and doesn't connect again, once stopped", () => {
      const stop = connect(true);
      const first = stream();

      stop();
      first.emit("error");
      vi.advanceTimersByTime(60_000);

      expect(first.readyState).toBe(FakeEventSource.CLOSED);
      expect(FakeEventSource.opened).toHaveLength(1);
      expect(invalidated()).toEqual([]);
    });
  });
});
