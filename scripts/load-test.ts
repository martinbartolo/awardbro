/* eslint-disable no-console -- a command-line report */
/**
 * A simulated live show against a deployment (BAR-20) or a local production build (BAR-78): a host
 * on the run view and the manage page, a big screen on the present page, and a room of voters on
 * their phones. The voters join over a few seconds, then vote in a burst when the host opens each
 * category, normal ones (some change their vote) and rankings in turn. The host closes and
 * reveals each one. The script reports:
 *
 * - how many requests each kind of page made, and why (what costs function calls on Vercel)
 * - how long each request took, and how many failed
 * - how fast host actions reached every page, and how soon the big screen showed the final count
 * - with a database URL, how many database connections the show used
 * - against a local server started by load-test-server.ts, the server's CPU time for the show and
 *   for each kind of request
 *
 *   node scripts/load-test.ts <preview URL> [--voters 300] [--join 15] [--burst 10] [--categories 2] [--talk 3]
 *   LOAD_TEST_DATABASE_URL="<direct URL>" node scripts/load-test.ts …   # also counts connections
 *
 * The pages' behaviour is copied from show-events.ts and the pages' queries: what each one fetches
 * when its stream opens, on each event and when a new category appears, batched in one request as
 * the tRPC client does, and the phones' spread after a host action. It refuses production (it asks
 * `vercel inspect`): it creates a show (deleted at the end) and makes hundreds of votes.
 *
 * Its times are a little pessimistic: Node's fetch shares HTTP/1.1 connections between every
 * voter and closes idle ones after a few seconds, where each phone keeps its own HTTP/2
 * connection; and the script's own event loop handles every page (its delay is in the report).
 * It doesn't simulate fetches when a tab regains focus. Its queries ask for one JSON answer per
 * batch, where the app's client asks for a streamed one (`httpBatchStreamLink`): the same
 * procedures, serialised a little differently.
 */
// Types only: Node strips them, so none of the app's modules load at run time
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { spawnSync } from "node:child_process";
import { monitorEventLoopDelay } from "node:perf_hooks";
import pg from "pg";

import type { AppRouter } from "../src/server/api/root";
import type { PageEvent } from "../src/server/events";

type Inputs = inferRouterInputs<AppRouter>["award"];
type Outputs = inferRouterOutputs<AppRouter>["award"];
type Procedure = keyof Outputs;

/** The options and their defaults: --voters 300 and so on */
const DEFAULTS = { voters: 300, join: 15, burst: 10, categories: 2, talk: 3 };
type Name = keyof typeof DEFAULTS;
const WHOLE: Name[] = ["voters", "categories"];
type Options = { base: string; local: boolean } & Record<Name, number>;

const USAGE = `Usage: node scripts/load-test.ts <preview URL> ${Object.entries(
  DEFAULTS,
)
  .map(([name, value]) => `[--${name} ${value}]`)
  .join(" ")}`;

const isLocal = (url: URL) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

/**
 * Refuses anything but a preview (or a local server): asks Vercel which environment the
 * deployment is, as production also answers on deployment URLs that look like a preview's
 */
function assertPreview(url: URL) {
  if (isLocal(url)) return;
  const inspect = /^[a-z0-9.-]+$/.test(url.hostname)
    ? spawnSync("vercel", ["inspect", url.hostname], {
        encoding: "utf8",
        shell: process.platform === "win32",
      })
    : undefined;
  const target = /^\s*target\s+(\S+)/m.exec(
    `${inspect?.stdout ?? ""}${inspect?.stderr ?? ""}`,
  )?.[1];
  if (target !== "preview") {
    console.error(
      target
        ? `Refusing to load test ${url.hostname}: it's a ${target} deployment. Use a preview URL.`
        : `Couldn't tell whether ${url.hostname} is a preview (\`vercel inspect\` needs a login and the linked project). Use a preview URL.`,
    );
    process.exit(1);
  }
}

function parseOptions(): Options {
  const [base, ...rest] = process.argv.slice(2);
  if (!base) {
    console.error(USAGE);
    process.exit(1);
  }
  const url = new URL(base);
  assertPreview(url);

  const values: Record<Name, number> = { ...DEFAULTS };
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i]!;
    const name = flag.replace(/^--/, "") as Name;
    if (!flag.startsWith("--") || !Object.hasOwn(DEFAULTS, name)) {
      console.error(`Unknown option ${flag}\n${USAGE}`);
      process.exit(1);
    }
    const value = Number(rest[i + 1]);
    const whole = WHOLE.includes(name);
    if (
      !(value > 0) ||
      !Number.isFinite(value) ||
      (whole && !Number.isInteger(value))
    ) {
      console.error(`${flag} needs a positive ${whole ? "whole " : ""}number`);
      process.exit(1);
    }
    values[name] = value;
  }
  return { base: url.origin, local: isLocal(url), ...values };
}

const options = parseOptions();
const started = Date.now();
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const random = (max: number) => Math.random() * max;
const elapsed = () => `${((Date.now() - started) / 1000).toFixed(1)} s`;
/** Stops every page at the end (and before the show is deleted) */
const stopAll = new AbortController();
const stopped = () => stopAll.signal.aborted;

// ---------------------------------------------------------------------------------------------
// Measurements

type Timing = { ms: number[]; failures: Map<string, number> };
const timings = new Map<string, Timing>();

/** Off while measuring each request's cost, so the show's request times stay the show's */
let timingRequests = true;

function timing(name: string): Timing {
  if (!timingRequests) return { ms: [], failures: new Map() };
  let found = timings.get(name);
  if (!found) {
    found = { ms: [], failures: new Map() };
    timings.set(name, found);
  }
  return found;
}

function fail(call: Timing, error: unknown) {
  const reason = error instanceof Error ? error.message : String(error);
  call.failures.set(reason, (call.failures.get(reason) ?? 0) + 1);
}

function quantiles(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: sorted.at(-1) };
}

/** How late the script's own timers run: if this is high, its times include its own queue */
const loopDelay = monitorEventLoopDelay();
loopDelay.enable();

/**
 * What each kind of page asked the server for during the show, and why: each request is a
 * function call on Vercel. Counted from when the show starts (after it's set up).
 */
type PageKind = "phone" | "big screen" | "run view" | "manage page";
const REASONS = [
  "page load",
  "stream",
  "on stream open",
  "after host action",
  "new category",
  "live count",
  "vote",
  "host action",
] as const;
type Reason = (typeof REASONS)[number];
type Tag = { page: PageKind; reason: Reason };
const requests = new Map<PageKind, Map<Reason, number>>();
let counting = false;

function count({ page, reason }: Tag) {
  if (!counting) return;
  const reasons = requests.get(page) ?? new Map<Reason, number>();
  requests.set(page, reasons);
  reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
}

/**
 * The server's CPU time so far in microseconds, from a local server started by
 * load-test-server.ts (undefined for a deployment, or a server started without the meter)
 */
async function serverCpu() {
  if (!options.local) return undefined;
  try {
    const res = await fetch(`${options.base}/__load-test/cpu`);
    if (!res.ok) return undefined;
    return ((await res.json()) as { micros: number }).micros;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------------------------
// Talking to the app as a browser would: tRPC over HTTP with a cookie jar per person

type Person = { name: string; cookies: Map<string, string> };

const person = (name: string): Person => ({ name, cookies: new Map() });

function keepCookies(who: Person, res: Response) {
  for (const header of res.headers.getSetCookie()) {
    const [pair = ""] = header.split(";");
    const at = pair.indexOf("=");
    who.cookies.set(pair.slice(0, at), pair.slice(at + 1));
  }
}

const cookieHeader = (who: Person) =>
  [...who.cookies].map(([key, value]) => `${key}=${value}`).join("; ");

type Envelope<T> = {
  result?: { data: { json: T } };
  error?: { json: { message: string } };
};

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    // Not the app's answer: Vercel's own error page, a firewall or a protected preview
    throw new Error(`${res.status} ${text.slice(0, 60).replace(/\s+/g, " ")}`);
  }
}

/** Calls a mutation (a POST), timing it under its name */
async function mutate<P extends Procedure>(
  who: Person,
  path: P,
  input: Inputs[P],
  tag?: Tag,
): Promise<Outputs[P]> {
  const call = timing(path);
  const at = performance.now();
  if (tag) count(tag);
  try {
    const res = await fetch(`${options.base}/api/trpc/award.${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(who),
      },
      body: JSON.stringify({ json: input }),
    });
    keepCookies(who, res);
    const body = await readJson<Envelope<Outputs[P]>>(res);
    if (!res.ok || !body.result) {
      throw new Error(`${res.status} ${body.error?.json.message ?? ""}`.trim());
    }
    call.ms.push(performance.now() - at);
    return body.result.data.json;
  } catch (error) {
    fail(call, error);
    throw error;
  }
}

type Call = { [P in Procedure]: { path: P; input: Inputs[P] } }[Procedure];
type Results<C extends readonly Call[]> = {
  [K in keyof C]: Outputs[C[K]["path"]];
};

/**
 * Runs queries in one request, as the page's tRPC client batches the queries it fetches at the
 * same moment (a GET with `batch=1`), timing it under their names
 */
async function query<const C extends readonly Call[]>(
  who: Person,
  /** Why the page sent it, to count it (nothing for requests outside the show) */
  tag: Tag | undefined,
  calls: C,
): Promise<Results<C>> {
  const call = timing(calls.map(c => c.path).join(" + "));
  const paths = calls.map(c => `award.${c.path}`).join(",");
  const input = JSON.stringify(
    Object.fromEntries(calls.map((c, i) => [i, { json: c.input }])),
  );
  const at = performance.now();
  if (tag) count(tag);
  try {
    const res = await fetch(
      `${options.base}/api/trpc/${paths}?batch=1&input=${encodeURIComponent(input)}`,
      { headers: { cookie: cookieHeader(who) } },
    );
    keepCookies(who, res);
    const body = await readJson<Envelope<unknown>[]>(res);
    const results = body.map((item, i) => {
      if (!item.result) {
        throw new Error(
          `${res.status} ${calls[i]!.path}: ${item.error?.json.message ?? ""}`.trim(),
        );
      }
      return item.result.data.json;
    });
    call.ms.push(performance.now() - at);
    return results as Results<C>;
  } catch (error) {
    fail(call, error);
    throw error;
  }
}

/** Loads a page's HTML, as opening the link would (and gets the voter's device cookie) */
async function loadPage(who: Person, path: string, tag?: Tag) {
  const call = timing(
    `page /${path.split("/")[1]}${path.endsWith("/run") ? "/…/run" : ""}`,
  );
  const at = performance.now();
  if (tag) count(tag);
  try {
    const res = await fetch(`${options.base}${path}`, {
      headers: { cookie: cookieHeader(who) },
    });
    keepCookies(who, res);
    await res.arrayBuffer();
    if (!res.ok) throw new Error(String(res.status));
    call.ms.push(performance.now() - at);
  } catch (error) {
    fail(call, error);
  }
}

let openStreams = 0;

/**
 * Listens to the show's events as EventSource would, connecting again when the stream ends.
 * `onOpen` runs on each stream's first event, with the show's version, as the pages check then.
 * Pages that show no live count (`votes` false) ask for no votes events, and a phone also asks
 * for the show in its show events, as the vote page does.
 */
function listen(
  who: Person,
  page: PageKind,
  code: string,
  votes: boolean,
  /** With the show's version, from the stream's first event (undefined if it couldn't say) */
  onOpen: (version: number | undefined) => void,
  onEvent: (event: PageEvent) => void,
) {
  const params = new URLSearchParams();
  if (!votes) params.set("votes", "0");
  if (page === "phone") params.set("show", "1");
  const url = `${options.base}/api/shows/${code}/events${params.size ? `?${params}` : ""}`;
  const open = timing("stream opens");

  void (async () => {
    while (!stopped()) {
      const at = performance.now();
      let opened = false;
      count({ page, reason: "stream" });
      try {
        const res = await fetch(url, {
          headers: { cookie: cookieHeader(who), accept: "text/event-stream" },
          signal: stopAll.signal,
        });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        open.ms.push(performance.now() - at);
        opened = true;
        openStreams++;
        let buffer = "";
        for await (const chunk of res.body.pipeThrough(
          new TextDecoderStream(),
        )) {
          buffer += chunk;
          let end;
          while ((end = buffer.indexOf("\n\n")) >= 0) {
            const block = buffer.slice(0, end).split("\n");
            buffer = buffer.slice(end + 2);
            const type = block
              .find(line => line.startsWith("event: "))
              ?.slice(7);
            const data = block
              .find(line => line.startsWith("data: "))
              ?.slice(6);
            if (type === "version" && data) {
              const { version } = JSON.parse(data) as {
                version: number | null;
              };
              onOpen(version ?? undefined);
            }
            if (type === "show") {
              // The show comes in SuperJSON, which for it is plain JSON (as the API's answers)
              const { show, ...rest } = JSON.parse(data ?? "{}") as {
                show?: { json: Outputs["getActiveCategory"] };
                votesRemoved?: true;
              };
              onEvent({ type, ...rest, ...(show && { show: show.json }) });
            }
            if (type === "votes" && data) {
              const { categoryId, count } = JSON.parse(data) as {
                categoryId: string;
                count?: number | null;
              };
              onEvent({
                type,
                categoryId,
                ...(count !== undefined && { count }),
              });
            }
          }
        }
      } catch (error) {
        if (stopped()) break;
        if (!opened) fail(open, error);
      } finally {
        if (opened) openStreams--;
      }
      // EventSource's retry, which the server sets to 1–2 s
      await sleep(1000 + random(1000));
    }
  })();
}

// ---------------------------------------------------------------------------------------------
// How fast each host action reaches the pages

type Step = { name: string; at: number; reached: Map<string, number> };
const steps: Step[] = [];
let currentStep: Step | undefined;

function heard(who: Person) {
  if (currentStep && !currentStep.reached.has(who.name)) {
    currentStep.reached.set(who.name, performance.now() - currentStep.at);
  }
}

// ---------------------------------------------------------------------------------------------
// The show

const host = person("host");
const show = await mutate(host, "createSession", {
  name: "Load test",
  password: `load-test-${Math.random().toString(36).slice(2)}`,
});
console.log(`${elapsed()}  show ${show.code} on ${options.base}`);

/** Deletes the show, also when the script fails or is stopped */
async function endShow() {
  // Phones would fetch the deleted show again: leave that out of the report
  stopAll.abort();
  await mutate(host, "deleteSession", { id: show.id }).catch(error =>
    console.error(`Couldn't delete show ${show.code}:`, error),
  );
}
const stop = (error?: unknown) => {
  if (error) console.error(error);
  void endShow().finally(() => process.exit(1));
};
process.once("SIGINT", () => stop());
process.once("uncaughtException", stop);
process.once("unhandledRejection", stop);

type CategoryType = "NORMAL" | "RANKING";

async function addCategory(name: string, type: CategoryType, names: string[]) {
  const category = await mutate(host, "addCategory", {
    sessionId: show.id,
    name,
    type,
    sourceCategories: [],
    ...(type === "RANKING" ? { rankingTop: 3 } : {}),
  });
  const nominations = [];
  for (const nomination of names) {
    nominations.push(
      await mutate(host, "addNomination", {
        categoryId: category.id,
        name: nomination,
      }),
    );
  }
  return { id: category.id, type, nominations };
}

const categories: Awaited<ReturnType<typeof addCategory>>[] = [];
for (let i = 0; i < options.categories; i++) {
  const type: CategoryType = i % 2 === 0 ? "NORMAL" : "RANKING";
  categories.push(
    await addCategory(`Award ${i + 1}`, type, [
      "Dune",
      "Barbie",
      "Oppenheimer",
      "Past Lives",
      "Poor Things",
      "Anatomy of a Fall",
    ]),
  );
}
type ShowCategory = (typeof categories)[number];

// The show starts: from here, requests are counted (setting a show up isn't part of running it)
counting = true;
const showStarted = Date.now();
const cpuAtStart = await serverCpu();

// ---------------------------------------------------------------------------------------------
// Database connections, sampled every second while the show runs

const database = process.env.LOAD_TEST_DATABASE_URL;
const connections = {
  samples: 0,
  before: 0,
  maxTotal: 0,
  maxActive: 0,
  maxListening: 0,
  limit: 0,
  failed: undefined as string | undefined,
};
const sampler = database
  ? (async () => {
      const client = new pg.Client({ connectionString: database });
      await client.connect();
      const limit = await client.query<{ max_connections: string }>(
        "SHOW max_connections",
      );
      connections.limit = Number(limit.rows[0]?.max_connections);
      while (!stopped()) {
        // event-hub.ts names its connections awardbro-events
        const { rows } = await client.query<{
          total: number;
          listening: number;
          active: number;
        }>(
          `SELECT count(*)::int AS total,
                  count(*) FILTER (WHERE application_name = 'awardbro-events')::int AS listening,
                  count(*) FILTER (WHERE state = 'active')::int AS active
             FROM pg_stat_activity
            WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()`,
        );
        const [row] = rows;
        if (row) {
          if (connections.samples === 0) connections.before = row.total;
          connections.samples++;
          connections.maxTotal = Math.max(connections.maxTotal, row.total);
          connections.maxActive = Math.max(connections.maxActive, row.active);
          connections.maxListening = Math.max(
            connections.maxListening,
            row.listening,
          );
        }
        await sleep(1000);
      }
      await client.end();
    })().catch((error: unknown) => {
      // A failed sample stops sampling, not the show
      connections.failed = String(error);
    })
  : undefined;

// ---------------------------------------------------------------------------------------------
// The host's pages and the big screen. Each one fetches its show (getSession) and, while a
// category shows a live count, that count (getLiveCount): the big screen while it's on the
// screen and not revealed (LiveVoting), the run view while voting is open (useLiveVoters). Votes
// events carry the count, so the page fetches it only when it starts showing it or missed some.

type Session = Outputs["getSession"];
/** When the page first showed each category's count (the public get none after the reveal) */
type Counts = Map<string, { count: number; at: number }>;
/**
 * The category whose live count the page shows, and a key that changes when the component
 * showing it mounts again (a new query, fetched as it mounts)
 */
type Live = { id: string; mount: string } | undefined;

function screen(
  who: Person,
  page: PageKind,
  sessionInput: Inputs["getSession"],
  live: ((session: Session) => Live) | undefined,
) {
  const counts: Counts = new Map();
  let liveId: string | undefined;
  let mounted: string | undefined;
  /** While the page's own step is on its way, its show query is held (see show-events.ts) */
  let holding = false;
  /** The version of the show the page holds (none before its first stream) */
  let held: number | undefined;

  const keepCount = (categoryId: string, count: number | null) => {
    if (count !== null && counts.get(categoryId)?.count !== count) {
      counts.set(categoryId, { count, at: Date.now() });
    }
  };
  const fetchCount = (reason: Reason, categoryId: string) =>
    query(who, { page, reason }, [
      { path: "getLiveCount", input: { categoryId } },
    ]).then(
      ([{ count }]) => keepCount(categoryId, count),
      () => undefined,
    );

  // Everything the page shows, in one request (or only the show, once the page's own step has
  // settled: optimistic.ts fetches the query it changed)
  const fetchShow = async (
    /** Nothing for the data the server rendered with the page, which isn't a request */
    reason: Reason | undefined,
    onlyTheShow = false,
  ) => {
    try {
      const tag = reason && { page, reason };
      const getSession = { path: "getSession", input: sessionInput } as const;
      let session: Session;
      if (liveId && !onlyTheShow) {
        const categoryId = liveId;
        let live;
        [session, live] = await query(who, tag, [
          getSession,
          { path: "getLiveCount", input: { categoryId: liveId } },
        ]);
        keepCount(categoryId, live.count);
      } else {
        [session] = await query(who, tag, [getSession]);
      }
      held = session.version;
      const next = live?.(session);
      const remounted = next && next.mount !== mounted;
      liveId = next?.id;
      mounted = next?.mount;
      if (remounted) void fetchCount("new category", next.id);
    } catch {
      // Counted in the request's failures
    }
  };

  listen(
    who,
    page,
    show.code,
    live !== undefined,
    version => {
      // The page's first stream opens just after it loaded, with what the server rendered: the
      // show as it is now (fetched here uncounted, to know it)
      if (held === undefined) void fetchShow(undefined);
      // Up to date: only the live count, as votes don't change the version (show-events.ts)
      else if (version === held) {
        if (liveId) void fetchCount("on stream open", liveId);
      } else void fetchShow("on stream open");
    },
    event => {
      if (event.type === "show") {
        heard(who);
        if (!holding) void fetchShow("after host action");
        // The held show is fetched once the step settles; the count isn't held
        else if (liveId) void fetchCount("after host action", liveId);
      } else if (event.categoryId === liveId) {
        // The count in the event, or a fetch without one (show-events.ts)
        if ("count" in event) keepCount(event.categoryId, event.count);
        else void fetchCount("live count", event.categoryId);
      }
    },
  );

  /** Runs one of the page's own steps, as optimistic.ts does: holds the show, then fetches it */
  const act = async <T>(step: Promise<T>) => {
    holding = true;
    try {
      return await step;
    } finally {
      holding = false;
      void fetchShow("after host action", true);
    }
  };
  return { counts, act };
}

await loadPage(host, `/manage/${show.code}/run`, {
  page: "run view",
  reason: "page load",
});
const runView = screen(host, "run view", { code: show.code }, session => {
  const open = session.categories.find(c => c.isActive && !c.votingClosed);
  return open && { id: open.id, mount: open.id };
});
// The host's laptop, signed in like the run view (the same cookies)
const managePage: Person = { name: "manage page", cookies: host.cookies };
await loadPage(managePage, `/manage/${show.code}`, {
  page: "manage page",
  reason: "page load",
});
screen(managePage, "manage page", { code: show.code }, undefined);
const bigScreenViewer = person("big screen");
await loadPage(bigScreenViewer, `/present/${show.code}`, {
  page: "big screen",
  reason: "page load",
});
const bigScreen = screen(
  bigScreenViewer,
  "big screen",
  { code: show.code, bigScreen: true },
  session => {
    // LiveVoting mounts again when voting closes: each scene has its own
    const live = session.categories.find(c => c.isActive && !c.revealed);
    return live && { id: live.id, mount: `${live.id}:${live.votingClosed}` };
  },
);

// ---------------------------------------------------------------------------------------------
// The voters

const voted = new Map<string, Set<string>>(
  categories.map(c => [c.id, new Set()]),
);
let changedVotes = 0;
/** When each category's last first vote was saved (a changed vote doesn't change the count) */
const lastVoteSaved = new Map<string, number>();

function shuffled<T>(items: T[]) {
  return items
    .map(item => ({ item, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

async function voter(index: number) {
  const who = person(`voter ${index}`);
  const handled = new Set<string>();
  /** The category whose votes the page shows (its getMyVotes query), if any */
  let activeId: string | undefined;
  /** The version of the show the phone holds (none before its first stream) */
  let held: number | undefined;
  /** Nothing for the data the server rendered with the page, which isn't a request */
  const fetchMyVotes = (reason: Reason | undefined, categoryId: string) =>
    query(who, reason && { page: "phone", reason }, [
      { path: "getMyVotes", input: { categoryId } },
    ]).catch(() => undefined);

  // What the phone does when it hears of a change it wasn't given: fetch the show and its own
  // votes (one request), then take the show
  const refresh = async (reason: Reason | undefined) => {
    if (stopped()) return;
    const tag = reason && ({ page: "phone", reason } satisfies Tag);
    const getActiveCategory = {
      path: "getActiveCategory",
      input: { code: show.code },
    } as const;
    const page = await (
      activeId
        ? query(who, tag, [
            getActiveCategory,
            { path: "getMyVotes", input: { categoryId: activeId } },
          ])
        : query(who, tag, [getActiveCategory])
    ).then(
      ([result]) => result,
      () => undefined,
    );
    if (page) await take(page, reason);
  };

  // Shows the show, and votes once if a category has just opened
  const take = async (
    page: Outputs["getActiveCategory"],
    reason: Reason | undefined,
  ) => {
    held = page.version;
    const active = page.category;
    const next = active && active.type !== "AGGREGATE" ? active.id : undefined;
    // A new category's votes are a new query, fetched as it mounts, unless nobody had voted in
    // it (the phone then knows it hasn't)
    const appeared = next && next !== activeId;
    activeId = next;
    if (appeared && !active?.noVotesYet) {
      await fetchMyVotes(reason && "new category", next);
    }
    const category = categories.find(c => c.id === active?.id);
    if (
      category &&
      active?.isActive &&
      !active.votingClosed &&
      !handled.has(category.id)
    ) {
      handled.add(category.id);
      void vote(category);
    }
  };

  const vote = async (category: ShowCategory) => {
    // People take a while to pick
    await sleep(random(options.burst * 1000));
    const picks = shuffled(category.nominations);
    const tag: Tag = { page: "phone", reason: "vote" };
    let first: (typeof picks)[number] | undefined;
    try {
      if (category.type === "NORMAL") {
        // A few favourites, so there's a winner
        first = Math.random() < 0.5 ? category.nominations[0]! : picks[0]!;
        await mutate(who, "vote", { nominationId: first.id }, tag);
      } else {
        await mutate(
          who,
          "submitRanking",
          {
            categoryId: category.id,
            rankings: picks
              .slice(0, 3)
              .map((n, i) => ({ nominationId: n.id, rank: i + 1 })),
          },
          tag,
        );
      }
      // The page shows the votes the server answers with, without fetching them
      voted.get(category.id)!.add(who.name);
      lastVoteSaved.set(category.id, Date.now());
      if (category.type === "NORMAL" && Math.random() < 0.15) {
        await sleep(1000 + random(3000));
        const other = picks.find(n => n !== first)!;
        await mutate(who, "vote", { nominationId: other.id }, tag);
        changedVotes++;
      }
    } catch {
      // Counted in the request's failures
    }
  };

  await loadPage(who, `/vote/${show.code}`, {
    page: "phone",
    reason: "page load",
  });
  listen(
    who,
    "phone",
    show.code,
    false,
    version => {
      // The first stream opens just after the page loaded, with what the server rendered (the
      // show and the voter's votes in it), fetched here uncounted to know it
      if (held === undefined) void refresh(undefined);
      // Up to date: nothing to fetch (show-events.ts)
      else if (version !== held) void refresh("on stream open");
    },
    event => {
      if (event.type !== "show") return;
      heard(who);
      // The show in the event: nothing to fetch, unless the host removed votes (show-events.ts)
      if ("show" in event) {
        // Unless the phone holds a later one
        if (held === undefined || held <= event.show.version) {
          void take(event.show, "after host action");
        }
        if (event.votesRemoved && activeId) {
          const categoryId = activeId;
          setTimeout(
            () => void fetchMyVotes("after host action", categoryId),
            random(1000),
          );
        }
        return;
      }
      // Phones spread their fetches over a second after a host action (`crowd`)
      setTimeout(() => void refresh("after host action"), random(1000));
    },
  );
}

console.log(
  `${elapsed()}  ${options.voters} voters joining over ${options.join} s`,
);
for (let i = 0; i < options.voters; i++) {
  void voter(i);
  await sleep((options.join * 1000) / options.voters);
}
await sleep(5000);
const listeners = options.voters + 3;
console.log(`${elapsed()}  ${openStreams}/${listeners} streams open`);

async function hostStep(
  name: string,
  categoryId: string,
  stage: Inputs["setCategoryStage"]["stage"],
  from: Inputs["setCategoryStage"]["from"],
) {
  const step: Step = { name, at: performance.now(), reached: new Map() };
  steps.push(step);
  currentStep = step;
  await runView.act(
    mutate(
      host,
      "setCategoryStage",
      { id: categoryId, stage, from },
      { page: "run view", reason: "host action" },
    ),
  );
  console.log(`${elapsed()}  ${name}`);
}

for (const [i, category] of categories.entries()) {
  const label = `${category.type === "NORMAL" ? "normal" : "ranking"} ${i + 1}`;
  await hostStep(`open ${label}`, category.id, "open", "ready");
  // The phones' spread (1 s), the burst, the vote changes (up to 4 s later), then a few seconds
  // for the last requests and counts
  await sleep(options.burst * 1000 + 9000);
  await hostStep(`close ${label}`, category.id, "closed", "open");
  await sleep(options.talk * 1000);
  await hostStep(`reveal ${label}`, category.id, "revealed", "closed");
  await sleep(options.talk * 1000);
  await hostStep(`next after ${label}`, category.id, "off", "revealed");
  await sleep(options.talk * 1000);
}
currentStep = undefined;
counting = false;
const showMinutes = (Date.now() - showStarted) / 60_000;
const cpuAtEnd = await serverCpu();

const final = await Promise.all(
  categories.map(c =>
    query(host, undefined, [{ path: "getCategory", input: { id: c.id } }]).then(
      ([category]) => category,
    ),
  ),
);
// Every page stops, as everyone goes home
stopAll.abort();

// ---------------------------------------------------------------------------------------------
// What each kind of request costs the server (a local server with the CPU meter only): each one
// on its own, with nothing else running, so the server's CPU time over it is that request's

type Sample = { name: string; run: () => Promise<unknown> };
const ROUNDS = 3;
/**
 * The process's CPU clock moves in steps (about 16 ms on Windows), so a round repeats a request
 * until the server has used this much CPU (or run it this many times), and divides
 */
const ROUND_CPU_MS = 500;
const MAX_RUNS_PER_ROUND = 400;
const costs = new Map<string, number[]>();

async function measureCosts() {
  // One page keeps listening, as during a show, so opening a stream doesn't connect to the
  // database each time. Without votes events, so a vote's cost doesn't include sending one.
  // It connects again when the server ends it, as a page does.
  const keeper = new AbortController();
  const keep = () =>
    fetch(`${options.base}/api/shows/${show.code}/events?votes=0`, {
      signal: keeper.signal,
    });
  let stream = await keep();
  void (async () => {
    while (!keeper.signal.aborted) {
      await stream.body?.pipeTo(new WritableStream()).catch(() => undefined);
      // Once calibration ends, this fails and the loop stops
      stream = await keep().catch(() => stream);
      await sleep(1000);
    }
  })();
  timingRequests = false;

  // Each run reads the meter once, which costs the server a little too: measured, then taken off
  const meterRuns = 500;
  const meterBefore = await cpuNow();
  for (let i = 0; i < meterRuns; i++) await cpuNow();
  const meterMicros = ((await cpuNow()) - meterBefore) / (meterRuns + 1);

  const calibration = await addCategory("Calibration", "NORMAL", [
    "One",
    "Two",
    "Three",
  ]);
  await mutate(host, "setCategoryStage", {
    id: calibration.id,
    stage: "open",
    from: "ready",
  });
  const someone = person("calibration");
  await loadPage(someone, `/vote/${show.code}`);

  const samples: Sample[] = [
    {
      name: "page /vote (first visit)",
      run: () => loadPage(person("new voter"), `/vote/${show.code}`),
    },
    {
      name: "page /present",
      run: () => loadPage(person("screen"), `/present/${show.code}`),
    },
    { name: "page /manage", run: () => loadPage(host, `/manage/${show.code}`) },
    {
      name: "page /manage/…/run",
      run: () => loadPage(host, `/manage/${show.code}/run`),
    },
    {
      name: "stream opens",
      run: async () => {
        const stream = new AbortController();
        const res = await fetch(
          `${options.base}/api/shows/${show.code}/events?votes=0`,
          { signal: stream.signal },
        );
        // Opened: the server has subscribed and sent its headers
        stream.abort();
        await res.body?.cancel().catch(() => undefined);
        // The server ends its side a moment later: count that in this run too
        await sleep(20);
      },
    },
    {
      name: "phone: show + own votes",
      run: () =>
        query(someone, undefined, [
          { path: "getActiveCategory", input: { code: show.code } },
          { path: "getMyVotes", input: { categoryId: calibration.id } },
        ]),
    },
    {
      name: "big screen: show + count",
      run: () =>
        query(someone, undefined, [
          { path: "getSession", input: { code: show.code, bigScreen: true } },
          { path: "getLiveCount", input: { categoryId: calibration.id } },
        ]),
    },
    {
      name: "run view: show",
      run: () =>
        query(host, undefined, [
          { path: "getSession", input: { code: show.code } },
        ]),
    },
    {
      name: "live count",
      run: () =>
        query(someone, undefined, [
          { path: "getLiveCount", input: { categoryId: calibration.id } },
        ]),
    },
    {
      name: "vote",
      run: () =>
        mutate(someone, "vote", {
          nominationId: calibration.nominations[Math.floor(random(3))]!.id,
        }),
    },
  ];

  for (const sample of samples) {
    const values: number[] = [];
    // A first run warms the code up, as on a server that's been running a while
    await sample.run().catch(() => undefined);
    for (let round = 0; round < ROUNDS; round++) {
      const before = await cpuNow();
      let used = 0;
      let runs = 0;
      while (used < ROUND_CPU_MS * 1000 && runs < MAX_RUNS_PER_ROUND) {
        await sample.run().catch(() => undefined);
        runs++;
        used = (await cpuNow()) - before;
      }
      values.push((used - runs * meterMicros) / 1000 / runs);
    }
    costs.set(sample.name, values);
  }
  keeper.abort();
  timingRequests = true;
}

/** The server's CPU time, or an error: a missed reading would make a cost up */
async function cpuNow() {
  const micros = await serverCpu();
  if (micros === undefined)
    throw new Error("Couldn't read the server's CPU time");
  return micros;
}

if (cpuAtStart !== undefined) await measureCosts();
await endShow();
await sampler;
loopDelay.disable();

// ---------------------------------------------------------------------------------------------
// The report

const ms = (value: number | undefined) =>
  value === undefined ? "-" : `${Math.round(value)}`;
const per = (value: number, by: number) => (value / by).toFixed(1);

const pages: Record<PageKind, number> = {
  phone: options.voters,
  "big screen": 1,
  "run view": 1,
  "manage page": 1,
};
const total = (page: PageKind) =>
  [...(requests.get(page)?.values() ?? [])].reduce((a, b) => a + b, 0);
const allRequests = (Object.keys(pages) as PageKind[])
  .map(total)
  .reduce((a, b) => a + b, 0);

console.log(
  `\nRequests per page during the show (${showMinutes.toFixed(1)} min, ${options.categories} categories): each is a function call on Vercel`,
);
console.table(
  Object.fromEntries(
    (Object.keys(pages) as PageKind[]).map(page => [
      page,
      {
        ...Object.fromEntries(
          REASONS.map(reason => [
            reason,
            per(requests.get(page)?.get(reason) ?? 0, pages[page]),
          ]),
        ),
        total: per(total(page), pages[page]),
        "per minute": per(total(page), pages[page] * showMinutes),
      },
    ]),
  ),
);
console.log(
  `  All pages: ${allRequests} requests, ${per(allRequests, options.voters)} per voter, ` +
    `${per(allRequests, options.voters * showMinutes)} per voter per minute`,
);

if (cpuAtStart !== undefined && cpuAtEnd !== undefined) {
  const cpuMs = (cpuAtEnd - cpuAtStart) / 1000;
  console.log(
    `\nServer CPU during the show: ${(cpuMs / 1000).toFixed(1)} s, ${ms(cpuMs / options.voters)} ms per voter, ` +
      `${ms(cpuMs / allRequests)} ms per request on average`,
  );
  console.log(
    `\nServer CPU per request, each on its own (ms, the median and range of ${ROUNDS} rounds of at least ${ROUND_CPU_MS} ms each)`,
  );
  console.table(
    Object.fromEntries(
      [...costs].map(([name, values]) => {
        const q = quantiles(values);
        return [
          name,
          {
            median: q.p50?.toFixed(1),
            min: Math.min(...values).toFixed(1),
            max: q.max?.toFixed(1),
          },
        ];
      }),
    ),
  );
}

console.log(`\nRequest times (ms)`);
console.table(
  Object.fromEntries(
    [...timings].map(([name, { ms: values, failures }]) => {
      const q = quantiles(values);
      const failed = [...failures.values()].reduce((a, b) => a + b, 0);
      return [
        name,
        {
          ok: values.length,
          failed,
          p50: ms(q.p50),
          p95: ms(q.p95),
          p99: ms(q.p99),
          max: ms(q.max),
        },
      ];
    }),
  ),
);
for (const [name, { failures }] of timings) {
  for (const [reason, count] of failures)
    console.log(`  ${name} failed ${count}×: ${reason}`);
}

console.log(
  `\nHost actions reaching the ${listeners} pages (ms after the host clicked)`,
);
console.table(
  Object.fromEntries(
    steps.map(step => {
      const q = quantiles([...step.reached.values()]);
      return [
        step.name,
        {
          reached: step.reached.size,
          p50: ms(q.p50),
          p95: ms(q.p95),
          max: ms(q.max),
        },
      ];
    }),
  ),
);

console.log(`\nCounts`);
categories.forEach((category, i) => {
  const expected = voted.get(category.id)!.size;
  const shown = bigScreen.counts.get(category.id);
  console.log(
    `  ${category.type} ${i + 1}: ${expected} voters' votes saved, the server counts ${final[i]!.estimatedVoters}, ` +
      `the big screen last showed ${shown?.count ?? "nothing"}` +
      (shown?.count === expected
        ? `, ${ms(shown.at - (lastVoteSaved.get(category.id) ?? shown.at))} ms after the last vote`
        : "") +
      `; the run view ${runView.counts.get(category.id)?.count ?? "nothing"}`,
  );
});
console.log(`  ${changedVotes} votes changed`);
// The histogram is in nanoseconds
console.log(
  `\nThe script's event loop delay: p99 ${ms(loopDelay.percentile(99) / 1e6)} ms, max ${ms(loopDelay.max / 1e6)} ms`,
);

if (connections.failed) {
  console.log(`\nStopped sampling connections: ${connections.failed}`);
}
if (database) {
  console.log(
    `\nDatabase connections (${connections.samples} samples, limit ${connections.limit}): ` +
      `${connections.before} open at the start, at most ${connections.maxTotal}, ${connections.maxActive} active, ${connections.maxListening} listening`,
  );
}
process.exit(0);
