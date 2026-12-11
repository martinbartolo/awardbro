import SuperJSON from "superjson";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Prisma } from "~/generated/prisma/client";
import {
  type ActiveCategory,
  readActiveCategory,
} from "~/server/active-category";
import { createEventHub, type EventHub } from "~/server/event-hub";
import { streamShowEvents } from "~/server/event-stream";
import {
  EVENTS_CHANNEL,
  notifyShow,
  type PageEvent,
  showVersion,
} from "~/server/events";
import { readLiveCount } from "~/server/live-count";
import { testDatabaseUrl } from "~/test/integration/database-url";
import { testDb } from "~/test/integration/db";
import {
  awardPaths,
  createShow,
  open,
  procedureNames,
  votedShow,
  writeRoutes,
} from "~/test/integration/show";
import { visitor } from "~/test/integration/visitor";

let hubs: EventHub[] = [];

type Readers = Parameters<typeof createEventHub>[1];

/** What the app's hub reads: what a voter's phone shows, and a category's live count */
const readers: Readers = {
  readShow: sessionId => readActiveCategory(testDb, { id: sessionId }),
  readCount: categoryId => readLiveCount(testDb, categoryId),
};

/** A hub of its own, as a fresh server instance has, closed after the test */
const newHub = (instead: Partial<Readers> = {}) => {
  const hub = createEventHub(testDatabaseUrl(), { ...readers, ...instead });
  hubs.push(hub);
  return hub;
};

afterEach(() => {
  hubs.forEach(hub => hub.close());
  hubs = [];
});

/**
 * Subscribes to a show's events, collecting them: as the big screen, or as a voter's phone with
 * `phone` (the show in show events, and no votes events)
 */
const listen = async (hub: EventHub, sessionId: string, phone = false) => {
  const events: PageEvent[] = [];
  const closed = vi.fn();
  const unsubscribe = await hub.subscribe(
    sessionId,
    event => events.push(event),
    closed,
    { withShow: phone, votes: !phone },
  );
  return { events, closed, unsubscribe };
};

/**
 * Long enough for a notification that was going to arrive to have arrived (and, at 1 s, for a
 * throttled one at the end of a burst)
 */
const settle = (ms = 300) => new Promise(resolve => setTimeout(resolve, ms));

/** Reads a show's version, as the events route does (undefined once it's deleted) */
const versionOf = (sessionId: string) => () => showVersion(testDb, sessionId);

it("covers every route that changes a show", () => {
  // Creating a show and entering its password change nothing a page shows; voting is tested below
  const silent = ["createSession", "verifyManageAccess"];
  const voting = ["vote", "submitRanking"];
  expect(procedureNames("mutation")).toEqual(
    awardPaths([...silent, ...voting, ...Object.keys(writeRoutes)]),
  );
});

/** The routes that delete votes, so phones fetch the voter's own again */
const votesRemoved = [
  "resetCategoryVotes",
  "resetAllVotes",
  "deleteNomination",
];

describe("write routes", () => {
  it.each(Object.entries(writeRoutes))(
    "%s tells the show's pages, and no other show's",
    async (route, call) => {
      const { host, show } = await votedShow();
      const other = await votedShow();
      const hub = newHub();
      // Subscribed on a fresh hub just before the write, as a page that has just connected
      const [mine, theirs] = await Promise.all([
        listen(hub, show.show.id),
        listen(hub, other.show.show.id),
      ]);

      const before = await versionOf(show.show.id)();
      const otherBefore = await versionOf(other.show.show.id)();
      await call(host.api, show);

      // Every host action moves the show's version on (a deleted show has none)
      expect(await versionOf(show.show.id)()).toBe(
        route === "deleteSession" ? undefined : before! + 1,
      );
      expect(await versionOf(other.show.show.id)()).toBe(otherBefore);
      // Every host action is a show event, resetting votes too (events.ts), which says so
      const expected = {
        type: "show",
        ...(votesRemoved.includes(route) && { votesRemoved: true }),
      };
      await vi.waitFor(() => expect(mine.events).toEqual([expected]));
      await settle();
      expect(mine.events).toEqual([expected]);
      expect(theirs.events).toEqual([]);
    },
  );

  it("sends nothing and keeps the version when the write fails", async () => {
    const host = visitor();
    const show = await createShow(host);
    const before = await versionOf(show.show.id)();
    const { events } = await listen(newHub(), show.show.id);

    // An aggregate can't be opened for voting
    await expect(
      host.api.setCategoryStage({ id: show.aggregate.id, stage: "open" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await settle();

    expect(events).toEqual([]);
    expect(await versionOf(show.show.id)()).toBe(before);
  });

  it("gives pages the version with the show", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    const version = await versionOf(show.show.id)();

    const voter = visitor();
    const { version: phone } = await voter.api.getActiveCategory({
      code: show.show.code,
    });
    const { version: screen } = await voter.api.getSession({
      code: show.show.code,
      bigScreen: true,
    });
    await voter.api.vote({ nominationId: show.film("normal", "Dune").id });

    expect([phone, screen]).toEqual([version, version]);
    // A vote isn't a change to the show
    expect(await versionOf(show.show.id)()).toBe(version);
  });

  it("sends an event only once its transaction commits", async () => {
    const show = await createShow(visitor());
    const { events } = await listen(newHub(), show.show.id);

    await expect(
      testDb.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1 FROM ${notifyShow(show.show.id, { type: "show" })}`;
        throw new Error("Rolled back");
      }),
    ).rejects.toThrow("Rolled back");
    await settle();

    expect(events).toEqual([]);
  });
});

describe("votes", () => {
  it("a vote tells the show's pages which category it's in", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    const { events } = await listen(newHub(), show.show.id);

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    await vi.waitFor(() =>
      expect(events).toEqual([
        { type: "votes", categoryId: show.normal.id, count: 1 },
      ]),
    );
  });

  it("a ranking tells the show's pages which category it's in", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.ranking.id);
    const { events } = await listen(newHub(), show.show.id);

    await visitor().api.submitRanking({
      categoryId: show.ranking.id,
      rankings: [
        { nominationId: show.film("ranking", "Dune").id, rank: 1 },
        { nominationId: show.film("ranking", "Barbie").id, rank: 2 },
      ],
    });

    await vi.waitFor(() =>
      expect(events).toEqual([
        { type: "votes", categoryId: show.ranking.id, count: 1 },
      ]),
    );
  });

  it("a refused vote tells nobody", async () => {
    const show = await createShow(visitor());
    const { events } = await listen(newHub(), show.show.id);

    // Voting hasn't opened
    await expect(
      visitor().api.vote({ nominationId: show.film("normal", "Dune").id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await settle();

    expect(events).toEqual([]);
  });

  it("a burst of votes becomes a few events, the last with the final count, read once for every page", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    const read = vi.fn(readers.readCount);
    const hub = newHub({ readCount: read });
    const [screen, runView, phone] = await Promise.all([
      listen(hub, show.show.id),
      listen(hub, show.show.id),
      listen(hub, show.show.id, true),
    ]);

    await Promise.all(
      Array.from({ length: 20 }, () =>
        visitor().api.vote({ nominationId: show.film("normal", "Dune").id }),
      ),
    );
    await settle(1000);

    const { events } = screen;
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events.length).toBeLessThan(20);
    const counts = events.map(event => {
      expect(event).toMatchObject({
        type: "votes",
        categoryId: show.normal.id,
      });
      return "count" in event ? event.count : undefined;
    });
    expect(counts.at(-1)).toBe(20);
    expect(counts).toEqual([...counts].sort((a, b) => a! - b!));
    expect(runView.events).toEqual(events);
    expect(read).toHaveBeenCalledTimes(events.length);
    // Phones show no live counts
    expect(phone.events).toEqual([]);
  });

  it("pages fetch the count themselves when a host action overtakes its read, which may be from before it", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });
    const screen = await listen(
      newHub({
        // The host resets the votes while the count is read
        readCount: async categoryId => {
          const count = await readers.readCount(categoryId);
          await writeRoutes.resetCategoryVotes(host.api, show);
          await settle();
          return count;
        },
      }),
      show.show.id,
    );

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    await vi.waitFor(() =>
      expect(screen.events).toEqual([
        { type: "show", votesRemoved: true },
        { type: "votes", categoryId: show.normal.id },
      ]),
    );
  });

  it("notices a host action during a count read even if the show's last page left and came back meanwhile", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });
    let rejoined: Awaited<ReturnType<typeof listen>> | undefined;
    let leaveDuringRead = false;
    const hub = newHub({
      readCount: async categoryId => {
        const count = await readers.readCount(categoryId);
        if (leaveDuringRead) {
          // The only page leaves (the hub disconnects), another joins, and the host resets
          first.unsubscribe();
          rejoined = await listen(hub, show.show.id);
          await writeRoutes.resetCategoryVotes(host.api, show);
          await settle();
        }
        return count;
      },
    });
    const first = await listen(hub, show.show.id);
    // A host action the hub has seen before the read
    await writeRoutes.resetCategoryVotes(host.api, show);
    await settle();
    leaveDuringRead = true;

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    await vi.waitFor(() =>
      expect(rejoined?.events).toEqual([
        { type: "show", votesRemoved: true },
        { type: "votes", categoryId: show.normal.id },
      ]),
    );
  });

  it("notices a host action during a count read that came while the show had no page here", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });
    let rejoined: Awaited<ReturnType<typeof listen>> | undefined;
    let leaveDuringRead = false;
    const hub = newHub({
      readCount: async categoryId => {
        const count = await readers.readCount(categoryId);
        if (leaveDuringRead) {
          // The show's only page leaves, the host resets meanwhile, and the page comes back
          first.unsubscribe();
          await writeRoutes.resetCategoryVotes(host.api, show);
          await settle();
          rejoined = await listen(hub, show.show.id);
        }
        return count;
      },
    });
    // Another show keeps the hub listening
    const other = await createShow(visitor());
    await listen(hub, other.show.id);
    const first = await listen(hub, show.show.id);
    leaveDuringRead = true;

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    await vi.waitFor(() =>
      expect(rejoined?.events).toEqual([
        { type: "votes", categoryId: show.normal.id },
      ]),
    );
  });

  it("pages fetch the count themselves when the server can't read it, and get none once it's hidden", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const [failed, hidden] = await Promise.all([
      listen(
        newHub({
          readCount: () => Promise.reject(new Error("The database is away")),
        }),
        show.show.id,
      ),
      listen(newHub({ readCount: () => Promise.resolve(null) }), show.show.id),
    ]);

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    const event = { type: "votes", categoryId: show.normal.id };
    await vi.waitFor(() => expect(failed.events).toEqual([event]));
    await vi.waitFor(() =>
      expect(hidden.events).toEqual([{ ...event, count: null }]),
    );
    vi.mocked(console.error).mockRestore();
  });
});

describe("voters' phones", () => {
  /** What the vote page would fetch now */
  const fetched = (code: string) => visitor().api.getActiveCategory({ code });

  /** The show in the phones' events, in order */
  const pushed = (events: PageEvent[]) =>
    events.map(event => ("show" in event ? event.show : undefined));

  it("get what they show in the show event, read once for them all", async () => {
    const host = visitor();
    const show = await createShow(host);
    const read = vi.fn(readers.readShow);
    const hub = newHub({ readShow: read });
    const [phone, otherPhone, screen] = await Promise.all([
      listen(hub, show.show.id, true),
      listen(hub, show.show.id, true),
      listen(hub, show.show.id),
    ]);

    await open(host, show.normal.id);

    await vi.waitFor(() => expect(phone.events).toHaveLength(1));
    const now = await fetched(show.show.code);
    expect(now.category?.id).toBe(show.normal.id);
    expect(phone.events).toEqual([{ type: "show", show: now }]);
    await vi.waitFor(() => expect(otherPhone.events).toEqual(phone.events));
    // Other pages fetch what they show, which differs between them
    expect(screen.events).toEqual([{ type: "show" }]);
    expect(read).toHaveBeenCalledOnce();
  });

  it("get each change in order, and the last one, after a quick run of host actions", async () => {
    const host = visitor();
    const show = await createShow(host);
    const read = vi.fn(readers.readShow);
    const phone = await listen(newHub({ readShow: read }), show.show.id, true);

    await open(host, show.normal.id);
    await writeRoutes.setRevealOptions(host.api, show);
    await open(host, show.ranking.id);
    const now = await fetched(show.show.code);

    await vi.waitFor(() => expect(pushed(phone.events).at(-1)).toEqual(now));
    await settle();
    const versions = pushed(phone.events).map(s => s!.version);
    expect(versions).toEqual([...new Set(versions)].sort((a, b) => a - b));
    // Actions that arrive during a read are covered by one read after it
    expect(read.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it("are told when votes were removed, with the show", async () => {
    const { host, show } = await votedShow();
    const phone = await listen(newHub(), show.show.id, true);

    await writeRoutes.resetAllVotes(host.api, show);

    const now = await fetched(show.show.code);
    await vi.waitFor(() =>
      expect(phone.events).toEqual([
        { type: "show", votesRemoved: true, show: now },
      ]),
    );
  });

  it("fetch the show themselves when the server can't read it", async () => {
    const host = visitor();
    const show = await createShow(host);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const phone = await listen(
      newHub({
        readShow: () => Promise.reject(new Error("The database is away")),
      }),
      show.show.id,
      true,
    );

    await open(host, show.normal.id);

    await vi.waitFor(() => expect(phone.events).toEqual([{ type: "show" }]));
    vi.mocked(console.error).mockRestore();
  });

  it("keep getting the show after sending it to one of them failed", async () => {
    const host = visitor();
    const show = await createShow(host);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const hub = newHub();
    await hub.subscribe(
      show.show.id,
      () => {
        throw new Error("A broken page");
      },
      () => undefined,
      { withShow: true },
    );
    const phone = await listen(hub, show.show.id, true);

    await open(host, show.normal.id);
    await vi.waitFor(() => expect(phone.events).toHaveLength(1));
    await writeRoutes.setRevealOptions(host.api, show);

    await vi.waitFor(() => expect(phone.events).toHaveLength(2));
    vi.mocked(console.error).mockRestore();
  });

  it("fetch the show themselves once it's deleted", async () => {
    const host = visitor();
    const show = await createShow(host);
    const phone = await listen(newHub(), show.show.id, true);

    await writeRoutes.deleteSession(host.api, show);

    await vi.waitFor(() => expect(phone.events).toEqual([{ type: "show" }]));
  });
});

describe("the hub", () => {
  it("closes the connection when the last page leaves, and opens it again", async () => {
    const host = visitor();
    const show = await createShow(host);
    const hub = newHub();

    const first = await listen(hub, show.show.id);
    first.unsubscribe();
    expect(hub.size).toBe(0);
    await vi.waitFor(async () => expect(await listeners()).toBe(0));

    const second = await listen(hub, show.show.id);
    await writeRoutes.setRevealOptions(host.api, show);
    await vi.waitFor(() => expect(second.events).toEqual([{ type: "show" }]));
    expect(first.events).toEqual([]);
  });

  it("closes every page when it loses the database, so they connect again", async () => {
    const show = await createShow(visitor());
    const hub = newHub();
    const page = await listen(hub, show.show.id);

    await testDb.$queryRaw`
      SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE ${listening}`;

    await vi.waitFor(() => expect(page.closed).toHaveBeenCalledOnce());
    expect(hub.size).toBe(0);
    // A page connecting again gets a new connection
    await listen(hub, show.show.id);
    expect(await listeners()).toBe(1);
  });
});

/** Picks the connections in pg_stat_activity listening for events */
const listening = Prisma.sql`datname = current_database() AND query = ${`LISTEN ${EVENTS_CHANNEL}`}`;

/** The number of database connections listening for events */
const listeners = async () => {
  const [row] = await testDb.$queryRaw<[{ count: bigint }]>`
    SELECT count(*) FROM pg_stat_activity WHERE ${listening}`;
  return Number(row.count);
};

describe("the event stream", () => {
  /** Reads Server-Sent Events from a response until `until` is true of the text so far */
  const readUntil = async (
    response: Response,
    until: (text: string) => boolean,
  ) => {
    const reader = response
      .body!.pipeThrough(new TextDecoderStream())
      .getReader();
    let text = "";
    while (!until(text)) {
      const { value, done } = await reader.read();
      if (done) break;
      text += value;
    }
    reader.releaseLock();
    return text;
  };

  it("leaves out votes events for a page that shows no live counts", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    const response = await streamShowEvents({
      hub: newHub(),
      sessionId: show.show.id,
      signal: new AbortController().signal,
      votes: false,
      version: versionOf(show.show.id),
    });

    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });
    await writeRoutes.setRevealOptions(host.api, show);

    const text = await readUntil(response, t => t.includes("event: show"));
    expect(text).not.toContain("event: votes");
  });

  it("streams the show's events as Server-Sent Events", async () => {
    const host = visitor();
    const show = await createShow(host);
    await open(host, show.normal.id);
    const version = (await versionOf(show.show.id)())!;
    const response = await streamShowEvents({
      hub: newHub(),
      sessionId: show.show.id,
      signal: new AbortController().signal,
      version: versionOf(show.show.id),
    });
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");

    await writeRoutes.setRevealOptions(host.api, show);
    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });

    const text = await readUntil(response, t => t.includes("event: votes"));
    expect(text).toMatch(/^retry: 1\d{3}\n\n/);
    expect(text.replace(/^retry: \d+\n\n/, "")).toBe(
      `event: version\ndata: {"version":${version}}\n\n` +
        "event: show\ndata: {}\n\n" +
        `event: votes\ndata: {"categoryId":"${show.normal.id}","count":1}\n\n`,
    );
  });

  it("sends a phone what it shows in SuperJSON, as the API does", async () => {
    const host = visitor();
    const show = await createShow(host);
    const response = await streamShowEvents({
      hub: newHub(),
      sessionId: show.show.id,
      signal: new AbortController().signal,
      votes: false,
      withShow: true,
      version: versionOf(show.show.id),
    });

    await open(host, show.normal.id);

    const text = await readUntil(response, t => t.includes("event: show"));
    const data = /event: show\ndata: (.*)\n\n/.exec(text)![1]!;
    const { show: sent } = JSON.parse(data) as {
      show: Parameters<typeof SuperJSON.deserialize>[0];
    };
    expect(SuperJSON.deserialize<ActiveCategory>(sent)).toEqual(
      await visitor().api.getActiveCategory({ code: show.show.code }),
    );
  });

  it("reads the version once it's listening, and sends what happens meanwhile after it", async () => {
    const host = visitor();
    const show = await createShow(host);
    const response = await streamShowEvents({
      hub: newHub(),
      sessionId: show.show.id,
      signal: new AbortController().signal,
      // A host action just as the stream opens: its event arrives while the version is read
      version: async () => {
        await writeRoutes.setRevealOptions(host.api, show);
        await settle();
        return versionOf(show.show.id)();
      },
    });

    const text = await readUntil(response, t => t.includes("event: show"));
    const version = (await versionOf(show.show.id)())!;
    expect(text.replace(/^retry: \d+\n\n/, "")).toBe(
      `event: version\ndata: {"version":${version}}\n\n` +
        "event: show\ndata: {}\n\n",
    );
  });

  it("sends a null version when it can't read it, so the page fetches everything", async () => {
    const host = visitor();
    const show = await createShow(host);
    const response = await streamShowEvents({
      hub: newHub(),
      sessionId: show.show.id,
      signal: new AbortController().signal,
      version: () => Promise.reject(new Error("The database is away")),
    });

    await writeRoutes.setRevealOptions(host.api, show);

    const text = await readUntil(response, t => t.includes("event: show"));
    expect(text.replace(/^retry: \d+\n\n/, "")).toBe(
      'event: version\ndata: {"version":null}\n\n' +
        "event: show\ndata: {}\n\n",
    );
  });

  it("sends a heartbeat, then ends and unsubscribes after its time", async () => {
    const show = await createShow(visitor());
    const hub = newHub();
    const response = await streamShowEvents({
      hub,
      sessionId: show.show.id,
      signal: new AbortController().signal,
      version: versionOf(show.show.id),
      streamMs: 250,
      heartbeatMs: 100,
    });

    // Read to the end of the stream
    const text = await readUntil(response, () => false);

    expect(text).toContain("event: ping\ndata: {}\n\n");
    expect(hub.size).toBe(0);
  });

  it("unsubscribes when the page goes away", async () => {
    const show = await createShow(visitor());
    const hub = newHub();
    const page = new AbortController();
    await streamShowEvents({
      hub,
      sessionId: show.show.id,
      signal: page.signal,
      version: versionOf(show.show.id),
    });
    expect(hub.size).toBe(1);

    page.abort();

    expect(hub.size).toBe(0);
  });
});
