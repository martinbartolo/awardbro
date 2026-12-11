/* eslint-disable no-console -- a command-line tool */
/**
 * End-to-end release check: a host, a co-host, voters and a stranger, each with their own cookies,
 * go through a whole show on a deployment through its pages and its API, and every page anyone can
 * open is checked. It creates its test shows and deletes them at the end, even if a check fails.
 * When to run it: "Releasing" in docs/development.md.
 *
 *   node scripts/release-check.ts <base URL, e.g. https://awardbro-git-dev-bartolo.vercel.app>
 *
 * Add a check here with every change hosts or voters can see, naming its issue.
 */
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { randomUUID } from "node:crypto";

import type { AppRouter } from "../src/server/api/root";

type Inputs = inferRouterInputs<AppRouter>["award"];
type Outputs = inferRouterOutputs<AppRouter>["award"];
type Procedure = keyof Outputs;

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) throw new Error("Pass the base URL");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean | undefined, detail = "") => {
  if (ok) passed++;
  else failures.push(`${name} ${detail}`);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${detail}`}`);
};

/** The API's answer: the data in SuperJSON's envelope, or an error */
type Envelope<T> = {
  result?: { data: { json: T } };
  error?: { json: { message: string; data?: { code?: string } } };
};

/** An error from the API, with its tRPC code (UNAUTHORIZED, BAD_REQUEST and so on) */
class ApiError extends Error {
  readonly code: string | undefined;
  constructor(message: string, code: string | undefined) {
    super(message);
    this.code = code;
  }
}

/** Someone using the site, with their own cookies */
function person() {
  const jar = new Map<string, string>();
  const send = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(BASE + path, {
      redirect: "manual",
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
      },
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair = ""] = c.split(";");
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return res;
  };
  const parse = async <T>(res: Response): Promise<T> => {
    const body = (await res.json()) as Envelope<T>;
    if (body.error || !body.result) {
      throw new ApiError(
        body.error?.json.message ?? `${res.status}`,
        body.error?.json.data?.code,
      );
    }
    return body.result.data.json;
  };
  return {
    page: (path: string, init?: RequestInit) => send(path, init),
    query: <P extends Procedure>(proc: P, input: Inputs[P]) =>
      send(
        `/api/trpc/award.${proc}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`,
      ).then(res => parse<Outputs[P]>(res)),
    mutate: <P extends Procedure>(proc: P, input: Inputs[P]) =>
      send(`/api/trpc/award.${proc}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ json: input }),
      }).then(res => parse<Outputs[P]>(res)),
  };
}
type Person = ReturnType<typeof person>;

/** The tRPC code a call fails with, or "no error" */
const errorCode = (call: Promise<unknown>) =>
  call.then(
    () => "no error",
    (error: unknown) =>
      error instanceof ApiError ? (error.code ?? error.message) : String(error),
  );

type Scored = {
  name: string;
  score: number | null;
  place: number | null;
};
const byName = (noms: Scored[]) =>
  Object.fromEntries(noms.map(n => [n.name, n.score]));
const placesOf = (noms: Scored[]) =>
  Object.fromEntries(noms.map(n => [n.name, n.place]));

/**
 * Listens to a show's live events (BAR-18): resolves with the data of the first event of `type`
 * that arrives within `ms`, or null. The stream opens before the action that should send it.
 */
async function nextEvent(
  who: Person,
  code: string,
  type: string,
  { ms = 8000, query = "" } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const res = await who.page(`/api/shows/${code}/events${query}`, {
    signal: controller.signal,
  });
  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const found = (async (): Promise<Record<string, unknown> | null> => {
    try {
      for (;;) {
        if (!reader) return null;
        const { value, done } = await reader.read();
        if (done) return null;
        buffer += decoder.decode(value, { stream: true });
        const match = new RegExp(`event: ${type}\\ndata: (.*)\\n`).exec(buffer);
        if (match?.[1]) return JSON.parse(match[1]) as Record<string, unknown>;
      }
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  })();
  return { status: res.status, type: res.headers.get("content-type"), found };
}

const host = person();
const coHost = person();
const [v1, v2, v3] = [person(), person(), person()];
const stranger = person();
const password = `rc-${randomUUID().slice(0, 12)}`;
let show;

try {
  // Pages anyone opens
  for (const path of ["/", "/create"]) {
    check(`${path} loads`, (await stranger.page(path)).status === 200);
  }
  // BAR-16: the help page is gone; old links land on the homepage
  const help = await stranger.page("/help");
  check(
    "/help redirects to the homepage",
    [307, 308].includes(help.status) &&
      (help.headers.get("location") ?? "").endsWith("/"),
    `${help.status} ${help.headers.get("location")}`,
  );
  const join = await stranger.page("/join");
  check(
    "/join redirects to the homepage's code field",
    [307, 308].includes(join.status) &&
      join.headers.get("location")?.endsWith("/#join"),
    `${join.status} ${join.headers.get("location")}`,
  );

  // BAR-34 and BAR-7: one canonical host; search gets only the public pages, previews get the rest
  const SITE = "https://www.awardbro.com";
  const robots = await (await stranger.page("/robots.txt")).text();
  check(
    "robots.txt blocks only /api/",
    robots.includes("Disallow: /api/") &&
      (robots.match(/Disallow:/g) ?? []).length === 1,
    JSON.stringify(robots),
  );
  check(
    "robots.txt links the www sitemap",
    robots.includes(`Sitemap: ${SITE}/sitemap.xml`),
  );
  const sitemap = await (await stranger.page("/sitemap.xml")).text();
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  const IDEAS = [
    "office-awards",
    "friends-awards",
    "family-awards",
    "sports-team-awards",
    "oscars-night",
  ];
  check(
    "the sitemap lists the homepage, create and the award ideas, on www",
    JSON.stringify(locs) ===
      JSON.stringify([
        `${SITE}/`,
        `${SITE}/create`,
        `${SITE}/ideas`,
        ...IDEAS.map(i => `${SITE}/ideas/${i}`),
      ]),
    JSON.stringify(locs),
  );

  // BAR-73/74: templates and the ideas pages
  const ideasIndex = await (await stranger.page("/ideas")).text();
  check(
    "/ideas lists every ideas page",
    IDEAS.every(i => ideasIndex.includes(`/ideas/${i}`)),
  );
  for (const i of IDEAS) {
    const res = await stranger.page(`/ideas/${i}`);
    const html = await res.text();
    check(
      `/ideas/${i} loads with its canonical and JSON-LD`,
      res.status === 200 &&
        html.includes(`<link rel="canonical" href="${SITE}/ideas/${i}"/>`) &&
        html.includes('"@type":"BreadcrumbList"') &&
        html.includes('"@type":"ItemList"'),
      `${res.status}`,
    );
  }
  const office = await (await stranger.page("/ideas/office-awards")).text();
  check(
    "an ideas page opens its template on the create page",
    office.includes('href="/create?template=office"'),
  );
  check(
    "an unknown ideas page is a 404",
    (await stranger.page("/ideas/nope")).status === 404,
  );
  const home = await (await stranger.page("/")).text();
  check(
    "the homepage's canonical is www",
    home.includes(`<link rel="canonical" href="${SITE}"/>`),
  );
  check(
    "the create page's canonical is www",
    (await (await stranger.page("/create")).text()).includes(
      `<link rel="canonical" href="${SITE}/create"/>`,
    ),
  );
  check(
    "the query that listed every room code is gone",
    (await errorCode(
      stranger.query("getPublicSessions" as Procedure, {} as never),
    )) === "NOT_FOUND",
  );

  // BAR-35, BAR-41, BAR-37: the homepage's own preview, the icons, the manifest, the bar colour
  const tagOf = (html: string, attr: string, name: string) =>
    new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1];
  // Previews point preview images at themselves (Next's social image fallback); production at www
  const local = (url: string) => {
    const u = new URL(url, SITE);
    return u.pathname + u.search;
  };
  // On a preview, Next.js puts images on the branch alias (awardbro-git-<branch>-bartolo.vercel.app), not the deployment URL
  const imageHost = (url: string) => {
    const o = new URL(url, SITE).origin;
    return /^https:\/\/awardbro-[a-z0-9-]+-bartolo\.vercel\.app$/.test(o)
      ? "preview"
      : o;
  };
  const expectedImageHost = BASE.includes("vercel.app") ? "preview" : SITE;
  const fetchSite = (url: string) => stranger.page(local(url));
  check(
    "the homepage links to the award ideas",
    home.includes('href="/ideas"'),
  );
  check(
    "the homepage's title is its own",
    home.includes(
      "<title>AwardBro: Make your own award show with live voting</title>",
    ),
  );
  check(
    "the homepage's preview has its url",
    tagOf(home, "property", "og:url") === SITE,
  );
  check(
    "the homepage's preview image is on the expected host",
    imageHost(tagOf(home, "property", "og:image") ?? "") === expectedImageHost,
    tagOf(home, "property", "og:image"),
  );
  const homeImage = await fetchSite(tagOf(home, "property", "og:image") ?? "");
  check(
    "the homepage's preview image loads",
    homeImage.status === 200 &&
      homeImage.headers.get("content-type") === "image/png",
    `${homeImage.status}`,
  );
  const createPage = await (await stranger.page("/create")).text();
  check(
    "the create page names the homepage's image, with alt text",
    local(tagOf(createPage, "property", "og:image") ?? "") ===
      "/opengraph-image" && !!tagOf(createPage, "property", "og:image:alt"),
    tagOf(createPage, "property", "og:image"),
  );
  check(
    "the bar colour is set once",
    (home.match(/<meta name="theme-color"/g) ?? []).length === 1,
  );
  for (const [path, type] of [
    ["/icon.svg", "image/svg+xml"],
    ["/favicon.ico", "image/"],
    ["/apple-icon.png", "image/png"],
    ["/icons/icon-192.png", "image/png"],
    ["/icons/icon-512.png", "image/png"],
    ["/icons/maskable-512.png", "image/png"],
  ] as const) {
    const res = await stranger.page(path);
    check(
      `${path} loads`,
      res.status === 200 && res.headers.get("content-type")?.startsWith(type),
      `${res.status} ${res.headers.get("content-type")}`,
    );
  }
  check(
    "the page links the SVG icon and the Apple icon",
    home.includes('<link rel="icon" href="/icon.svg') &&
      home.includes('<link rel="apple-touch-icon" href="/apple-icon.png'),
  );
  const manifest = (await (
    await stranger.page("/manifest.webmanifest")
  ).json()) as { name?: string; icons?: unknown[]; display?: string };
  check(
    "the manifest has the name, icons and no start_url",
    manifest.name === "AwardBro" &&
      manifest.icons?.length === 3 &&
      !("start_url" in manifest) &&
      manifest.display === "browser",
    JSON.stringify(manifest).slice(0, 160),
  );

  // BAR-36: structured data on the homepage
  const ld = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(
    home,
  );
  const graph = ld?.[1]
    ? ((
        JSON.parse(ld[1]) as { "@graph"?: { "@type": string; logo?: string }[] }
      )["@graph"] ?? [])
    : [];
  check(
    "the homepage describes the organization, site and app as JSON-LD",
    JSON.stringify(graph.map(n => n["@type"])) ===
      JSON.stringify(["Organization", "WebSite", "WebApplication"]),
    ld?.[1] ? ld[1].slice(0, 120) : "none",
  );
  check(
    "the JSON-LD logo loads",
    (await fetch(graph[0]?.logo ?? "https://www.awardbro.com/missing"))
      .status === 200,
  );

  // BAR-38: referrer policy and analytics
  check(
    "pages pass on only the site's address as referrer",
    home.includes('<meta name="referrer" content="strict-origin"/>'),
  );
  for (const script of [
    "/_vercel/insights/script.js",
    "/_vercel/speed-insights/script.js",
  ]) {
    const res = await fetch(BASE + script);
    check(`Vercel serves ${script}`, res.status === 200, `${res.status}`);
  }

  // An old link with a show's slug (from before room codes) still works
  const old = await stranger.page("/vote/testing-awards");
  check(
    "an old slug link redirects to the code URL",
    [307, 308].includes(old.status) &&
      /\/vote\/[2-9A-HJKMNP-TV-Z]{4}$/.test(old.headers.get("location") ?? ""),
    `${old.status} ${old.headers.get("location")}`,
  );

  // Creating a show
  check(
    "a show without a password is refused",
    (await errorCode(
      host.mutate("createSession", { name: "Release check", password: "" }),
    )) === "BAD_REQUEST",
  );
  show = await host.mutate("createSession", {
    name: "Release check",
    password,
  });
  check(
    "a show gets a room code",
    /^[2-9A-HJKMNP-TV-Z]{4}$/.test(show.code),
    show.code,
  );
  const code = show.code;

  // Categories of every type
  const normal = await host.mutate("addCategory", {
    sessionId: show.id,
    name: "Best Film",
    type: "NORMAL",
    sourceCategories: [],
  });
  const image = await host.mutate("addCategory", {
    sessionId: show.id,
    name: "Best Poster",
    type: "IMAGE",
    sourceCategories: [],
  });
  const ranking = await host.mutate("addCategory", {
    sessionId: show.id,
    name: "Top Films",
    type: "RANKING",
    rankingTop: 2,
    sourceCategories: [],
  });
  /** Nominates the same three films in a category, returning their ids by name */
  const nominateFilms = async (categoryId: string) => {
    const add = async (name: string) =>
      (await host.mutate("addNomination", { categoryId, name })).id;
    return {
      Dune: await add("Dune"),
      Barbie: await add("Barbie"),
      Oppenheimer: await add("Oppenheimer"),
    };
  };
  const films = {
    normal: await nominateFilms(normal.id),
    ranking: await nominateFilms(ranking.id),
  };
  const posters: string[] = [];
  for (const name of ["Poster A", "Poster B"]) {
    posters.push(
      (
        await host.mutate("addNomination", {
          categoryId: image.id,
          name,
          description: `https://picsum.photos/seed/${name.replace(" ", "")}/200.jpg`,
        })
      ).id,
    );
  }
  const aggregate = await host.mutate("addCategory", {
    sessionId: show.id,
    name: "Overall",
    type: "AGGREGATE",
    sourceCategories: [normal.id, ranking.id],
  });
  const agg = await host.query("getCategory", { id: aggregate.id });
  check(
    "an aggregate copies its sources' nominations",
    agg.nominations.length === 3,
    `${agg.nominations.length}`,
  );
  check(
    "nominations can't be added to an aggregate",
    (await errorCode(
      host.mutate("addNomination", { categoryId: aggregate.id, name: "Extra" }),
    )) === "BAD_REQUEST",
  );

  // Pages for the show
  for (const p of ["vote", "present", "manage"]) {
    check(
      `/${p}/<code> loads`,
      (await host.page(`/${p}/${code}`)).status === 200,
    );
  }
  // BAR-15: the run view, for the host only
  const run = await host.page(`/manage/${code}/run`);
  check(
    "/manage/<code>/run loads for the host",
    run.status === 200 && (await run.text()).includes("Running order"),
  );
  const runStranger = await stranger.page(`/manage/${code}/run`);
  check(
    "the run view asks a stranger for the password",
    (await runStranger.text()).includes(
      "Enter the show&#x27;s password to run it",
    ),
  );
  const lower = await stranger.page(`/vote/${code.toLowerCase()}`);
  check(
    "a lowercase code redirects to the code URL",
    [307, 308].includes(lower.status) &&
      lower.headers.get("location")?.endsWith(`/vote/${code}`),
    `${lower.status}`,
  );
  const unknown = await stranger.page("/vote/ZZZZZZ");
  check("an unknown code is a 404", unknown.status === 404);
  // BAR-26: a page of its own, with the room-code box
  check(
    "the 404 page offers the room-code box",
    (await unknown.text()).includes("This show isn"),
  );
  const found = await stranger.query("findShow", {
    code: ` ${code.slice(0, 2).toLowerCase()} ${code.slice(2)}`,
  });
  check(
    "the homepage field finds the show ignoring case and spaces",
    found.code === code,
  );
  check(
    "an unknown code says so",
    (await errorCode(stranger.query("findShow", { code: "ZZZZ" }))) ===
      "NOT_FOUND",
  );

  // Access
  check(
    "a stranger can't change the show",
    (await errorCode(
      stranger.mutate("setCategoryStage", { id: normal.id, stage: "open" }),
    )) === "UNAUTHORIZED",
  );
  check(
    "a wrong password is refused",
    (await errorCode(
      stranger.mutate("verifyManageAccess", {
        code,
        password: "wrong-password",
      }),
    )) === "UNAUTHORIZED",
  );
  await coHost.mutate("verifyManageAccess", { code, password });
  check(
    "the right password lets a co-host manage",
    (await errorCode(
      coHost.mutate("setCategoryStage", { id: normal.id, stage: "off" }),
    )) === "no error",
  );
  const leaked = JSON.stringify(await stranger.query("getSession", { code }));
  check(
    "the password hash is never sent",
    !leaked.includes('"password"') && !/\$2[aby]\$/.test(leaked),
  );

  // Voting: closed, then open. Voters open the vote page first, which gives them a device cookie.
  for (const v of [v1, v2, v3]) await v.page(`/vote/${code}`);
  const votePage = await (await stranger.page(`/vote/${code}`)).text();
  check(
    "the vote page's title has the show's name",
    votePage.includes("<title>Vote in Release check | AwardBro</title>"),
  );
  const presentPage = await (await stranger.page(`/present/${code}`)).text();
  check(
    "the big screen's title has the show's name",
    presentPage.includes(
      "<title>Release check on the big screen | AwardBro</title>",
    ),
  );
  for (const [page, html] of [
    ["vote", votePage],
    ["present", presentPage],
  ] as const) {
    const imageUrl = tagOf(html, "property", "og:image") ?? "";
    check(
      `the ${page} page's preview image is the show's own`,
      imageHost(imageUrl) === expectedImageHost &&
        local(imageUrl).startsWith(`/${page}/${code}/opengraph-image`),
      imageUrl,
    );
    const image = await fetch(BASE + local(imageUrl));
    check(
      `the ${page} page's preview image loads, without a cookie`,
      image.status === 200 &&
        image.headers.get("content-type") === "image/png" &&
        image.headers.getSetCookie().length === 0,
      `${image.status} ${image.headers.getSetCookie().length}`,
    );
    // Vercel's CDN keeps s-maxage for itself: a second fetch comes from its cache
    const again = await fetch(BASE + local(imageUrl));
    check(
      `the ${page} page's preview image is cached by the CDN`,
      ["HIT", "STALE"].includes(again.headers.get("x-vercel-cache") ?? ""),
      `${again.headers.get("x-vercel-cache")} ${again.headers.get("cache-control")}`,
    );
  }
  const missingImage = await fetch(`${BASE}/vote/ZZ0Z/opengraph-image`);
  check(
    "a missing show's preview image falls back",
    missingImage.status === 200 &&
      missingImage.headers.get("content-type") === "image/png",
  );
  check(
    "the vote page stays out of search",
    votePage.includes('<meta name="robots" content="noindex, nofollow'),
  );
  check(
    "the vote page's preview URL is on www",
    votePage.includes(
      `<meta property="og:url" content="https://www.awardbro.com/vote/${code}"/>`,
    ),
  );

  // Live events (BAR-18): a host action reaches an open stream as a show event
  const showEvent = await nextEvent(stranger, code, "show");
  check(
    "the live events stream opens",
    showEvent.status === 200 && showEvent.type?.startsWith("text/event-stream"),
    `${showEvent.status} ${showEvent.type}`,
  );
  // BAR-79: the stream starts with the show's version, so a page that holds it fetches nothing
  const versionEvent = await nextEvent(stranger, code, "version");
  const version = (await versionEvent.found)?.version;
  check(
    "the live events stream starts with the show's version",
    typeof version === "number",
    JSON.stringify(version),
  );
  // BAR-82: a phone's stream carries what it shows in the show event
  const phoneEvent = await nextEvent(v1, code, "show", { query: "?show=1" });
  // BAR-86: the stream pings every 20 s, so a page can tell a dead stream from a quiet one
  const ping = await nextEvent(stranger, code, "ping", { ms: 30_000 });
  check(
    "a vote in a closed category is refused",
    (await errorCode(
      v1.mutate("vote", { nominationId: films.normal.Dune }),
    )) === "BAD_REQUEST",
  );
  await host.mutate("setCategoryStage", {
    id: normal.id,
    stage: "open",
    from: "ready",
  });
  check("a host action reaches the stream", (await showEvent.found) !== null);
  const phoneShow = (await phoneEvent.found)?.show;
  check(
    "a phone's stream carries the show in the show event",
    typeof phoneShow === "object" && phoneShow !== null,
    String(JSON.stringify(phoneShow)).slice(0, 200),
  );
  const votesEvent = await nextEvent(stranger, code, "votes");
  await v1.mutate("vote", { nominationId: films.normal.Dune });
  const votes = await votesEvent.found;
  check(
    "a vote reaches the stream with its category",
    votes?.categoryId === normal.id,
  );
  // BAR-80: with the category's live count, so screens don't fetch it
  check(
    "a vote's event carries the live count",
    typeof votes?.count === "number" && votes.count >= 1,
    JSON.stringify(votes),
  );
  await v2.mutate("vote", { nominationId: films.normal.Barbie });
  await v3.mutate("vote", { nominationId: films.normal.Dune });
  const mine = await v1.query("getMyVotes", { categoryId: normal.id });
  check(
    "a voter's own vote is read back",
    mine.length === 1 && mine[0]?.nominationId === films.normal.Dune,
  );
  const hidden = byName(
    (await stranger.query("getCategory", { id: normal.id })).nominations,
  );
  check(
    "scores stay hidden from non-hosts before the reveal",
    Object.values(hidden).every(s => s === null),
    JSON.stringify(hidden),
  );
  check(
    "the host sees live scores",
    byName((await host.query("getCategory", { id: normal.id })).nominations)
      .Dune === 2,
  );
  // BAR-61: the vote page's own query has the category on the big screen, without scores
  const ballot = await stranger.query("getActiveCategory", { code });
  check(
    "the vote page's query has the category on the big screen",
    ballot.name === "Release check" && ballot.category?.id === normal.id,
    JSON.stringify(ballot).slice(0, 120),
  );
  check(
    "the vote page's query has no scores",
    !JSON.stringify(ballot).includes('"score"') &&
      !JSON.stringify(ballot).includes("_count"),
  );
  const bigScreen = (await host.query("getSession", { code, bigScreen: true }))
    .categories;
  check(
    "the big screen shows the host only what the audience sees",
    bigScreen.length === 1 &&
      Object.values(byName(bigScreen[0]?.nominations ?? [])).every(
        s => s === null,
      ),
    JSON.stringify(bigScreen.map(c => byName(c.nominations))),
  );
  check(
    "voting in an aggregate is refused",
    (await errorCode(
      v1.mutate("vote", { nominationId: agg.nominations[0]?.id ?? "" }),
    )) === "BAD_REQUEST",
  );

  // BAR-15: closing voting before the reveal refuses votes, and shows no scores yet
  await host.mutate("setCategoryStage", {
    id: normal.id,
    stage: "closed",
    from: "open",
  });
  check(
    "a vote after voting closes is refused",
    (await errorCode(
      v2.mutate("vote", { nominationId: films.normal.Dune }),
    )) === "BAD_REQUEST",
  );
  check(
    "scores stay hidden once voting closes",
    byName((await stranger.query("getCategory", { id: normal.id })).nominations)
      .Dune === null,
  );
  check(
    "a step from an out-of-date page is refused",
    (await errorCode(
      coHost.mutate("setCategoryStage", {
        id: normal.id,
        stage: "closed",
        from: "open",
      }),
    )) === "CONFLICT",
  );
  check(
    "opening voting in an aggregate is refused",
    (await errorCode(
      host.mutate("setCategoryStage", { id: aggregate.id, stage: "open" }),
    )) === "BAD_REQUEST",
  );

  // Reveal
  await host.mutate("setCategoryStage", {
    id: normal.id,
    stage: "revealed",
    from: "closed",
  });
  const revealed = byName(
    (await stranger.query("getCategory", { id: normal.id })).nominations,
  );
  check(
    "everyone sees revealed scores",
    revealed.Dune === 2 && revealed.Barbie === 1 && revealed.Oppenheimer === 0,
    JSON.stringify(revealed),
  );
  const places = placesOf(
    (await stranger.query("getCategory", { id: normal.id })).nominations,
  );
  check(
    "revealed nominations have places, with none for no votes",
    places.Dune === 1 && places.Barbie === 2 && places.Oppenheimer === null,
    JSON.stringify(places),
  );
  await host.mutate("setRevealOptions", {
    id: normal.id,
    hideVoteCounts: true,
  });
  const hiddenCounts = (await stranger.query("getCategory", { id: normal.id }))
    .nominations;
  check(
    "hiding vote counts sends places without scores",
    Object.values(byName(hiddenCounts)).every(s => s === null) &&
      placesOf(hiddenCounts).Dune === 1,
    JSON.stringify(hiddenCounts.map(n => [n.name, n.score, n.place])),
  );
  await host.mutate("setRevealOptions", {
    id: normal.id,
    hideVoteCounts: false,
  });
  check(
    "a vote after the reveal is refused",
    (await errorCode(
      v2.mutate("vote", { nominationId: films.normal.Dune }),
    )) === "BAD_REQUEST",
  );

  // Image and ranking categories
  await host.mutate("setCategoryStage", { id: image.id, stage: "open" });
  await v1.mutate("vote", { nominationId: posters[0] ?? "" });
  check(
    "an image vote is saved",
    (await v1.query("getMyVotes", { categoryId: image.id })).length === 1,
  );
  await host.mutate("setCategoryStage", { id: ranking.id, stage: "open" });
  await v1.mutate("submitRanking", {
    categoryId: ranking.id,
    rankings: [
      { nominationId: films.ranking.Oppenheimer, rank: 1 },
      { nominationId: films.ranking.Dune, rank: 2 },
    ],
  });
  await v2.mutate("submitRanking", {
    categoryId: ranking.id,
    rankings: [
      { nominationId: films.ranking.Dune, rank: 1 },
      { nominationId: films.ranking.Barbie, rank: 2 },
    ],
  });
  // BAR-15: reveal options are set at the reveal step; winner only shows non-hosts first place only
  await host.mutate("setRevealOptions", { id: ranking.id, winnerOnly: true });
  await host.mutate("setCategoryStage", { id: ranking.id, stage: "revealed" });
  const winnerOnly = byName(
    (await stranger.query("getCategory", { id: ranking.id })).nominations,
  );
  check(
    "winner only reveals only first place to non-hosts",
    winnerOnly.Dune === 3 &&
      winnerOnly.Oppenheimer === null &&
      winnerOnly.Barbie === null,
    JSON.stringify(winnerOnly),
  );
  await host.mutate("setRevealOptions", { id: ranking.id, winnerOnly: false });
  const points = byName(
    (await stranger.query("getCategory", { id: ranking.id })).nominations,
  );
  check(
    "ranking points are 2 for 1st and 1 for 2nd, added up",
    points.Dune === 3 && points.Oppenheimer === 2 && points.Barbie === 1,
    JSON.stringify(points),
  );

  // BAR-26: what a category reveals is only its three options, never the votes behind them
  const reveals = (await stranger.query("getCategory", { id: normal.id }))
    .reveals;
  check(
    "reveal options carry no vote counts",
    JSON.stringify(Object.keys(reveals).sort()) ===
      JSON.stringify(["hideVoteCounts", "revealed", "winnerOnly"]),
    JSON.stringify(reveals).slice(0, 120),
  );

  // BAR-22: the big screen follows the host's theme for it
  await host.mutate("setScreenTheme", { sessionId: show.id, theme: "PAPER" });
  check(
    "the big screen's theme can be set to light",
    (await stranger.query("getSession", { code, bigScreen: true }))
      .screenTheme === "PAPER",
  );
  check(
    "a stranger can't set the big screen's theme",
    (await errorCode(
      stranger.mutate("setScreenTheme", { sessionId: show.id, theme: "NIGHT" }),
    )) === "UNAUTHORIZED",
  );

  // Aggregate of both, once revealed
  await host.mutate("setCategoryStage", {
    id: aggregate.id,
    stage: "revealed",
  });
  const totals = byName(
    (await stranger.query("getCategory", { id: aggregate.id })).nominations,
  );
  check(
    "the aggregate adds up its sources",
    totals.Dune === 5 && totals.Oppenheimer === 2 && totals.Barbie === 2,
    JSON.stringify(totals),
  );

  // BAR-26: once every award is revealed and none is on the big screen, it ends with the winners
  check(
    "no finale while an award is on the big screen",
    (await stranger.query("getSession", { code, bigScreen: true })).finale ===
      null,
  );
  await host.mutate("setCategoryStage", { id: image.id, stage: "revealed" });
  await host.mutate("setCategoryStage", { id: image.id, stage: "off" });
  const finale = (await stranger.query("getSession", { code, bigScreen: true }))
    .finale;
  const winnersOf = (name: string) =>
    finale?.find(a => a.name === name)?.winners;
  check(
    "the finale lists every award with its winners",
    finale?.length === 4 &&
      JSON.stringify(winnersOf("Best Film")) === JSON.stringify(["Dune"]) &&
      JSON.stringify(winnersOf("Overall")) === JSON.stringify(["Dune"]),
    JSON.stringify(finale).slice(0, 200),
  );

  // Editing (BAR-65): a rename keeps its votes; places can't change once a ranking has votes
  await host.mutate("updateNomination", {
    id: films.normal.Barbie,
    name: "Barbie (2023)",
  });
  const renamed = byName(
    (await host.query("getCategory", { id: normal.id })).nominations,
  );
  check(
    "a renamed nomination keeps its votes",
    renamed["Barbie (2023)"] === 1 && !("Barbie" in renamed),
    JSON.stringify(renamed),
  );
  await host.mutate("updateCategory", {
    id: normal.id,
    name: "Best Picture",
    description: "The big one",
  });
  const edited = await host.query("getCategory", { id: normal.id });
  check(
    "a category can be renamed",
    edited.name === "Best Picture" && edited.description === "The big one",
  );
  check(
    "a ranking's places can't change after votes",
    (await errorCode(
      host.mutate("updateCategory", {
        id: ranking.id,
        name: "Top Films",
        rankingTop: 3,
      }),
    )) === "BAD_REQUEST",
  );
  check(
    "a stranger can't edit",
    (await errorCode(
      stranger.mutate("updateNomination", {
        id: films.normal.Dune,
        name: "Hacked",
      }),
    )) === "UNAUTHORIZED",
  );

  // Running order (BAR-66): new categories go last, and a category moves one place at a time
  const order = async () =>
    (await stranger.query("getSession", { code })).categories.map(c => c.name);
  check(
    "categories are in the order they were added",
    JSON.stringify(await order()) ===
      JSON.stringify(["Best Picture", "Best Poster", "Top Films", "Overall"]),
    JSON.stringify(await order()),
  );
  await host.mutate("moveCategory", { id: aggregate.id, direction: "up" });
  check(
    "moving a category up swaps it with the one above",
    JSON.stringify(await order()) ===
      JSON.stringify(["Best Picture", "Best Poster", "Overall", "Top Films"]),
    JSON.stringify(await order()),
  );
  await host.mutate("addCategory", {
    sessionId: show.id,
    name: "Late Award",
    type: "NORMAL",
    sourceCategories: [],
  });
  check("a new category goes last", (await order()).at(-1) === "Late Award");

  // Picture links (BAR-64): share links are stored as the picture's own address
  const imgur = await host.mutate("addNomination", {
    categoryId: image.id,
    name: "Poster C",
    description: "https://imgur.com/AbC12xY",
  });
  check(
    "an imgur page link is stored as the picture's address",
    imgur.description === "https://i.imgur.com/AbC12xY.jpg",
    imgur.description ?? undefined,
  );
  check(
    "a Google Photos link is refused",
    (await errorCode(
      host.mutate("addNomination", {
        categoryId: image.id,
        name: "Poster D",
        description: "https://photos.app.goo.gl/AbC123",
      }),
    )) === "BAD_REQUEST",
  );

  // BAR-73: a show from a template starts with its categories, in order, with no nominations
  const templated = await host.mutate("createSession", {
    name: "Release check template",
    password: `rc-${randomUUID().slice(0, 8)}`,
    template: "family",
  });
  try {
    const t = await host.query("getSession", { code: templated.code });
    check(
      "a show from a template starts with its categories in order",
      t.categories.map(c => c.name).join("|") ===
        "Best Host|Best Cook|Best Gift Giver|Unsung Hero|Funniest Family Moment|Most Likely to Fall Asleep on the Sofa|Photo of the Year|Top 3 Moments",
      t.categories.map(c => c.name).join("|"),
    );
    check(
      "a template adds no nominations",
      t.categories.every(c => c.nominations.length === 0),
    );
    check(
      "an unknown template is refused",
      (await errorCode(
        host.mutate("createSession", {
          name: "x",
          password: "secret1",
          template: "nope" as never,
        }),
      )) === "BAD_REQUEST",
    );

    // BAR-75: a Top 3 with two nominations takes a ranking of two
    const top3 = t.categories.find(c => c.name === "Top 3 Moments");
    if (!top3) throw new Error("The family template has no Top 3 Moments");
    const [wedding, trip] = [
      await host.mutate("addNomination", {
        categoryId: top3.id,
        name: "The Wedding",
      }),
      await host.mutate("addNomination", {
        categoryId: top3.id,
        name: "The Trip",
      }),
    ];
    await host.mutate("setCategoryStage", {
      id: top3.id,
      stage: "open",
      from: "ready",
    });
    const rv = person();
    await rv.page(`/vote/${templated.code}`);
    await rv.mutate("submitRanking", {
      categoryId: top3.id,
      rankings: [
        { nominationId: trip.id, rank: 1 },
        { nominationId: wedding.id, rank: 2 },
      ],
    });
    const short = byName(
      (await host.query("getCategory", { id: top3.id })).nominations,
    );
    check(
      "a ranking with fewer nominations than places is taken, scored as the places say",
      short["The Trip"] === 3 && short["The Wedding"] === 2,
      JSON.stringify(short),
    );
    check(
      "a ranking of fewer than every nomination is refused",
      (await errorCode(
        rv.mutate("submitRanking", {
          categoryId: top3.id,
          rankings: [{ nominationId: trip.id, rank: 1 }],
        }),
      )) === "BAD_REQUEST",
    );
  } finally {
    await host
      .mutate("deleteSession", { id: templated.id })
      .catch(() => undefined);
  }

  // Cleanup
  check("the live events stream pings", (await ping.found) !== null);

  await host.mutate("deleteSession", { id: show.id });
  show = null;
  check(
    "deleting the show removes it",
    (await errorCode(stranger.query("findShow", { code }))) === "NOT_FOUND",
  );
} catch (error) {
  failures.push(
    `crashed: ${error instanceof Error ? error.message : String(error)}`,
  );
  console.log("CRASH", error);
} finally {
  if (show)
    await host.mutate("deleteSession", { id: show.id }).catch(() => undefined);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.join("\n"));
  process.exit(1);
}
