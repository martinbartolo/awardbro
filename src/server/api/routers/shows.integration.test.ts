import { describe, expect, it } from "vitest";

import { ROOM_CODE } from "~/lib/join";
import { findShowByUrl } from "~/server/shows";
import { testDb } from "~/test/integration/db";
import {
  awardPaths,
  createShow,
  FILMS,
  open,
  procedureNames,
  reveal,
  setStage,
  type Show,
  showState,
  votedShow,
} from "~/test/integration/show";
import { expectError, type Visitor, visitor } from "~/test/integration/visitor";

/** Every query, called on a show the way its pages do */
const queries = {
  getSession: (api, s) => api.getSession({ code: s.show.code }),
  getActiveCategory: (api, s) => api.getActiveCategory({ code: s.show.code }),
  getCategory: (api, s) => api.getCategory({ id: s.ranking.id }),
  getLiveCount: (api, s) => api.getLiveCount({ categoryId: s.ranking.id }),
  getMyVotes: (api, s) => api.getMyVotes({ categoryId: s.ranking.id }),
  findShow: (api, s) => api.findShow({ code: s.show.code }),
} satisfies Record<
  string,
  (api: Visitor["api"], show: Show) => Promise<unknown>
>;

describe("the password hash", () => {
  it("covers every query", () => {
    expect(procedureNames("query")).toEqual(awardPaths(Object.keys(queries)));
  });

  it("is never in a query's response, for the host, a voter or anyone else", async () => {
    const { host, voter, show } = await votedShow({ password: "secret1" });
    const { password: hash } = await testDb.session.findUniqueOrThrow({
      where: { id: show.show.id },
    });
    expect(hash).toMatch(/^\$2/);

    for (const [name, query] of Object.entries(queries)) {
      const responses = await Promise.all(
        [host, voter, visitor()].map(({ api }) => query(api, show)),
      );
      for (const response of responses.map(r => JSON.stringify(r))) {
        expect(response, name).not.toContain(hash);
        expect(response, name).not.toContain('"password"');
      }
    }
  });

  it("is never in the response of the routes that create a show or grant access", async () => {
    const created = await visitor().api.createSession({
      name: "Movie Awards",
      password: "secret1",
    });
    const access = await visitor().api.verifyManageAccess({
      code: created.code,
      password: "secret1",
    });

    for (const response of [created, access]) {
      expect(JSON.stringify(response)).not.toMatch(/password|\$2[aby]\$/);
    }
  });
});

describe("a show from a template", () => {
  const categoriesOf = (sessionId: string) =>
    testDb.category.findMany({
      where: { sessionId },
      orderBy: { position: "asc" },
      select: { name: true, type: true, rankingTop: true, position: true },
    });

  it("starts with the template's categories, in its order, and no nominations", async () => {
    const show = await visitor().api.createSession({
      name: "Team Awards",
      password: "secret1",
      template: "office",
    });

    const normal = (name: string) => ({
      name,
      type: "NORMAL",
      rankingTop: null,
    });
    expect(await categoriesOf(show.id)).toEqual(
      [
        normal("Unsung Hero"),
        normal("Best Newcomer"),
        normal("Team Player of the Year"),
        normal("Most Helpful"),
        normal("Funniest Person"),
        normal("Moment of the Year"),
        normal("Most Likely to Reply All"),
        { name: "Photo of the Year", type: "IMAGE", rankingTop: null },
        { name: "Top 3 Moments of the Year", type: "RANKING", rankingTop: 3 },
      ].map((category, position) => ({ ...category, position })),
    );
    expect(
      await testDb.nomination.count({
        where: { category: { sessionId: show.id } },
      }),
    ).toBe(0);
  });

  it("starts empty without one, and is refused with an unknown one", async () => {
    const show = await visitor().api.createSession({
      name: "Awards",
      password: "secret1",
    });
    expect(await categoriesOf(show.id)).toEqual([]);

    await expectError(
      visitor().api.createSession({
        name: "Awards",
        password: "secret1",
        // @ts-expect-error: not a template
        template: "nope",
      }),
      "BAD_REQUEST",
    );
  });
});

describe("a room code", () => {
  const create = () =>
    visitor().api.createSession({ name: "Awards", password: "secret1" });

  it("is given to every new show: four characters from the alphabet, different for each, and no slug", async () => {
    const shows = await Promise.all(Array.from({ length: 20 }, create));
    for (const { code } of shows) {
      // Four characters, without 0/O, 1/I/L or U
      expect(code).toMatch(ROOM_CODE);
    }
    expect(new Set(shows.map(show => show.code)).size).toBe(shows.length);

    // Slugs are only for shows from before room codes
    const saved = await testDb.session.findMany({ select: { slug: true } });
    for (const { slug } of saved) expect(slug).toBeNull();
  });

  it("finds a show by the code typed on the homepage, ignoring case and spaces", async () => {
    const { api } = visitor();
    const { code } = await create();
    const spaced = `  ${code.slice(0, 2).toLowerCase()} ${code.slice(2)} `;

    for (const typed of [code, spaced]) {
      expect(await api.findShow({ code: typed }), typed).toEqual({ code });
    }
    await expectError(api.findShow({ code: "no-such-show" }), "NOT_FOUND");
    await expectError(api.findShow({ code: " " }), "BAD_REQUEST");
  });

  describe("in a page's URL", () => {
    /** A show from before room codes, with the slug it was created with */
    const oldShow = (slug: string) =>
      testDb.session.create({
        data: { name: "Old Awards", slug },
        select: { code: true },
      });

    it("finds the show, and its name, by its code, also typed in lowercase", async () => {
      const { code } = await create();
      expect(await findShowByUrl(testDb, code)).toEqual({
        code,
        name: "Awards",
      });
      expect((await findShowByUrl(testDb, code.toLowerCase()))?.code).toBe(
        code,
      );
      expect(await findShowByUrl(testDb, "ZZZZZ")).toBeNull();
    });

    it("finds an older show by the slug in its old links", async () => {
      const { code } = await oldShow("movie-awards");
      expect((await findShowByUrl(testDb, "movie-awards"))?.code).toBe(code);
    });

    it("keeps an old link on its own show when its slug reads like another show's code", async () => {
      // Two shows from before room codes, the first given a code that reads like the second's
      // slug when codes were added (new codes avoid slugs). The code has letters, so its lowercase
      // form differs from it: a random one can be all digits.
      const code = "K7QF";
      await testDb.session.create({
        data: { name: "Old Awards", slug: "first-show", code },
      });
      const lookalike = await oldShow(code.toLowerCase());

      expect((await findShowByUrl(testDb, code.toLowerCase()))?.code).toBe(
        lookalike.code,
      );
      expect((await findShowByUrl(testDb, code))?.code).toBe(code);
    });
  });
});

/** How many nominations with this name the category has */
const copies = (categoryId: string, name: string) =>
  testDb.nomination.count({ where: { categoryId, name } });

describe("an aggregate category", () => {
  const addAggregate = (show: Show, sourceCategories: string[]) =>
    show.addCategory({ name: "Overall", type: "AGGREGATE", sourceCategories });

  it("can't use another show's category, an aggregate, or a missing category as a source, and changes neither show", async () => {
    const [show, other] = await Promise.all([
      createShow(visitor()),
      createShow(visitor()),
    ]);
    const states = () =>
      Promise.all([showState(show.show.id), showState(other.show.id)]);
    const before = await states();

    await Promise.all(
      [
        [other.normal.id],
        [show.normal.id, other.ranking.id],
        [show.aggregate.id],
        [show.normal.id, "missing"],
      ].map(sources => expectError(addAggregate(show, sources), "BAD_REQUEST")),
    );

    expect(await states()).toEqual(before);
  });

  it("accepts the same source listed twice", async () => {
    const show = await createShow(visitor());

    const aggregate = await addAggregate(show, [
      show.normal.id,
      show.normal.id,
    ]);

    const nominations = await testDb.nomination.findMany({
      where: { categoryId: aggregate.id },
    });
    expect(nominations.map(n => n.name).sort()).toEqual([...FILMS].sort());
  });

  it("gets one copy of a nomination added to any of its sources", async () => {
    const host = visitor();
    const show = await createShow(host);

    await host.api.addNomination({
      categoryId: show.normal.id,
      name: "Poor Things",
    });
    await host.api.addNomination({
      categoryId: show.ranking.id,
      name: "Poor Things",
    });

    expect(await copies(show.aggregate.id, "Poor Things")).toBe(1);
  });
});

describe("a nomination with the same name as another in its category", () => {
  // Each show's normal category already has Dune, with no description
  const addDune = (show: Show, name: string, description?: string) =>
    show.addNomination({ categoryId: show.normal.id, name, description });

  it.each([
    ["the same name", "Dune", undefined],
    ["a different case and spaces", "  dune ", undefined],
    ["an empty description", "Dune", ""],
  ])(
    "is refused with %s and the same description",
    async (_, name, description) => {
      const show = await createShow(visitor());

      await expectError(addDune(show, name, description), "BAD_REQUEST");

      expect(await copies(show.normal.id, "Dune")).toBe(1);
    },
  );

  it("is refused with an exact repeat of a description too", async () => {
    const show = await createShow(visitor());
    await addDune(show, "Dune", "Part Two");

    await expectError(addDune(show, "Dune", " Part Two "), "BAD_REQUEST");
  });

  it("is copied into a new aggregate once, with the first one's description", async () => {
    const show = await createShow(visitor());
    await addDune(show, "Dune", "Part Two");

    const overall = await show.addCategory({
      name: "Overall 2",
      type: "AGGREGATE",
      sourceCategories: [show.normal.id],
    });

    expect(
      await testDb.nomination.findMany({
        where: { categoryId: overall.id, name: "Dune" },
        select: { description: true },
      }),
    ).toEqual([{ description: null }]);
  });

  it("can't be added to an aggregate, whose nominations come from its sources", async () => {
    const show = await createShow(visitor());

    await expectError(
      show.addNomination({
        categoryId: show.aggregate.id,
        name: "Poor Things",
      }),
      "BAD_REQUEST",
    );
  });

  it("is allowed with a different description, and the aggregate adds them together", async () => {
    const host = visitor();
    const show = await createShow(host);
    const second = await addDune(show, "Dune", "Part Two");
    await open(host, show.normal.id);
    await visitor().api.vote({ nominationId: show.film("normal", "Dune").id });
    await visitor().api.vote({ nominationId: second.id });

    const aggregate = await visitor().api.getCategory({
      id: show.aggregate.id,
    });

    expect(await copies(show.normal.id, "Dune")).toBe(2);
    expect(
      aggregate.nominations.filter(n => n.name === "Dune").map(n => n.score),
    ).toEqual([2]);
  });
});

describe("the big screen", () => {
  it("says which award of the show is on it, and nothing when none is", async () => {
    const host = visitor();
    const show = await createShow(host);
    const screen = visitor().api;
    const bigScreen = { code: show.show.code, bigScreen: true };
    expect((await screen.getSession(bigScreen)).progress).toBeNull();

    // The two categories added at once may come in either order
    const order = (await host.api.getSession({ code: show.show.code }))
      .categories;
    await open(host, show.ranking.id);
    expect((await screen.getSession(bigScreen)).progress).toEqual({
      award: order.findIndex(c => c.id === show.ranking.id) + 1,
      of: 3,
    });
    // Host pages see the whole show, so they don't need it
    expect(
      (await host.api.getSession({ code: show.show.code })).progress,
    ).toBeNull();
  });

  it("ends the show with every award's winners, once all are revealed and none is on it", async () => {
    const { host, voter, show } = await votedShow();
    // Hosts' own pages and the screen during the show get none
    const finale = async () =>
      (await voter.api.getSession({ code: show.show.code, bigScreen: true }))
        .finale;
    expect(await finale()).toBeNull();

    for (const id of [show.normal.id, show.ranking.id, show.aggregate.id]) {
      await setStage(host, id, "closed");
      await reveal(host, id);
    }
    // The last award still on the screen
    expect(await finale()).toBeNull();
    await setStage(host, show.aggregate.id, "off");

    const awards = await finale();
    expect(awards?.map(a => a.name).sort()).toEqual(
      ["Best Film", "Overall", "Top Films"].sort(),
    );
    const byName = Object.fromEntries(awards!.map(a => [a.name, a]));
    expect(byName["Best Film"]?.winners).toEqual(["Dune"]);
    expect(byName["Top Films"]?.winners).toEqual(["Dune"]);
    expect(byName.Overall?.hasNominations).toBe(true);
    expect(
      (await host.api.getSession({ code: show.show.code })).finale,
    ).toBeNull();
  });

  it("sends what a category reveals as its three options, never the votes behind them", async () => {
    const { voter, show } = await votedShow();
    const { categories } = await voter.api.getSession({ code: show.show.code });
    for (const category of categories) {
      expect(Object.keys(category.reveals).sort()).toEqual([
        "hideVoteCounts",
        "revealed",
        "winnerOnly",
      ]);
    }
  });

  it("follows the theme the host sets: dark by default, or light", async () => {
    const host = visitor();
    const show = await createShow(host, { password: "secret1" });
    const getTheme = async () =>
      (
        await visitor().api.getSession({
          code: show.show.code,
          bigScreen: true,
        })
      ).screenTheme;
    expect(await getTheme()).toBe("NIGHT");

    await host.api.setScreenTheme({ sessionId: show.show.id, theme: "PAPER" });
    expect(await getTheme()).toBe("PAPER");
    await expectError(
      visitor().api.setScreenTheme({ sessionId: show.show.id, theme: "NIGHT" }),
      "UNAUTHORIZED",
    );
    expect(await getTheme()).toBe("PAPER");
  });
});

describe("deleting", () => {
  it("a show removes its categories, nominations and votes, and leaves other shows alone", async () => {
    const { host, show } = await votedShow();
    const other = await votedShow();
    const otherBefore = await showState(other.show.show.id);
    expect((await showState(show.show.id)).votes).toHaveLength(3);

    await host.api.deleteSession({ id: show.show.id });

    expect(await showState(show.show.id)).toEqual({
      session: null,
      categories: [],
      nominations: [],
      votes: [],
    });
    expect(await showState(other.show.show.id)).toEqual(otherBefore);
  });

  it("a category removes its nominations and votes, and its place as an aggregate source", async () => {
    const { host, show } = await votedShow();

    await host.api.deleteCategory({ id: show.normal.id });

    const after = await showState(show.show.id);
    expect(after.categories.map(c => c.name).sort()).toEqual([
      "Overall",
      "Top Films",
    ]);
    expect(
      after.nominations.filter(n => n.categoryId === show.normal.id),
    ).toEqual([]);
    expect(after.votes.map(v => v.rank).sort()).toEqual([1, 2]);
    const aggregate = await testDb.category.findUniqueOrThrow({
      where: { id: show.aggregate.id },
      include: { sourceCategories: { select: { id: true } } },
    });
    expect(aggregate.sourceCategories).toEqual([{ id: show.ranking.id }]);
  });

  it("a nomination removes its votes", async () => {
    const { host, show } = await votedShow();

    await host.api.deleteNomination({ id: show.film("normal", "Dune").id });

    const after = await showState(show.show.id);
    expect(after.votes.map(v => v.rank).sort()).toEqual([1, 2]);
  });
});
