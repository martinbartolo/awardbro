import { beforeEach, describe, expect, it } from "vitest";

import { testDb } from "~/test/integration/db";
import {
  createShow,
  open,
  reveal,
  scoresByName,
  setStage,
  type Show,
  votedShow,
} from "~/test/integration/show";
import { expectError, type Visitor, visitor } from "~/test/integration/visitor";

let host: Visitor;
let voter: Visitor;
let show: Show;

beforeEach(async () => {
  host = visitor();
  voter = visitor();
  show = await createShow(host);
});

/** The voter's votes as `category:film` → rank (null for a normal vote) */
const votesOf = async (v: Visitor) =>
  Object.fromEntries(
    (
      await testDb.vote.findMany({
        where: { deviceId: v.deviceId! },
        include: { nomination: { select: { name: true, categoryId: true } } },
      })
    ).map(vote => [
      `${vote.nomination.categoryId === show.normal.id ? "normal" : "ranking"}:${vote.nomination.name}`,
      vote.rank,
    ]),
  );

const voteFor = (film: string, v = voter) =>
  v.api.vote({ nominationId: show.film("normal", film).id });

/** Submits a ranking of [category, film, rank] entries to the ranking category */
const submit = (entries: ["normal" | "ranking", string, number][]) =>
  voter.api.submitRanking({
    categoryId: show.ranking.id,
    rankings: entries.map(([category, film, rank]) => ({
      nominationId: show.film(category, film).id,
      rank,
    })),
  });

/** Ranks films from the ranking category in this order */
const rank = (...films: string[]) =>
  submit(films.map((film, i) => ["ranking", film, i + 1]));

describe("voting in a normal category", () => {
  it("saves the vote while the category is open", async () => {
    await open(host, show.normal.id);

    await voteFor("Dune");

    expect(await votesOf(voter)).toEqual({ "normal:Dune": null });
    expect(await voter.api.getMyVotes({ categoryId: show.normal.id })).toEqual([
      { nominationId: show.film("normal", "Dune").id, rank: null },
    ]);
  });

  it("replaces the voter's previous vote", async () => {
    await open(host, show.normal.id);

    await voteFor("Dune");
    await voteFor("Barbie");

    expect(await votesOf(voter)).toEqual({ "normal:Barbie": null });
  });

  it("keeps each device's vote separate", async () => {
    await open(host, show.normal.id);
    const other = visitor();

    await voteFor("Dune");
    await voteFor("Barbie", other);

    expect(await votesOf(voter)).toEqual({ "normal:Dune": null });
    expect(await votesOf(other)).toEqual({ "normal:Barbie": null });
  });

  it("rejects a vote before the category opens", async () => {
    await expectError(voteFor("Dune"), "BAD_REQUEST");
    expect(await votesOf(voter)).toEqual({});
  });

  it("rejects a vote after the host opens another category", async () => {
    await open(host, show.normal.id);
    await open(host, show.ranking.id);

    await expectError(voteFor("Dune"), "BAD_REQUEST");
    expect(await votesOf(voter)).toEqual({});
  });

  it("rejects a vote without a device cookie", async () => {
    await open(host, show.normal.id);

    await expectError(
      voteFor("Dune", visitor({ deviceId: null })),
      "UNAUTHORIZED",
    );
    expect(await testDb.vote.count()).toBe(0);
  });

  it("rejects a vote for a nomination that doesn't exist", async () => {
    await expectError(voter.api.vote({ nominationId: "missing" }), "NOT_FOUND");
  });
});

describe("voting in other categories", () => {
  it("rejects votes in an aggregate category, even while it's on the big screen", async () => {
    // Older shows could put an aggregate on the screen with voting open
    await testDb.category.update({
      where: { id: show.aggregate.id },
      data: { isActive: true },
    });
    const nomination = await testDb.nomination.findFirstOrThrow({
      where: { categoryId: show.aggregate.id },
    });

    await expectError(
      voter.api.vote({ nominationId: nomination.id }),
      "BAD_REQUEST",
    );
    expect(await testDb.vote.count()).toBe(0);
  });

  it("rejects a single vote in a ranking category", async () => {
    await open(host, show.ranking.id);

    await expectError(
      voter.api.vote({ nominationId: show.film("ranking", "Dune").id }),
      "BAD_REQUEST",
    );
    expect(await testDb.vote.count()).toBe(0);
  });
});

describe("ranking", () => {
  it("saves a valid ranking while the category is open", async () => {
    await open(host, show.ranking.id);

    await rank("Dune", "Barbie");

    expect(await votesOf(voter)).toEqual({
      "ranking:Dune": 1,
      "ranking:Barbie": 2,
    });
  });

  it("gives the voter only their own ranking, best first", async () => {
    await open(host, show.ranking.id);

    await submit([
      ["ranking", "Barbie", 2],
      ["ranking", "Dune", 1],
    ]);

    expect(await voter.api.getMyVotes({ categoryId: show.ranking.id })).toEqual(
      [
        { nominationId: show.film("ranking", "Dune").id, rank: 1 },
        { nominationId: show.film("ranking", "Barbie").id, rank: 2 },
      ],
    );
    for (const other of [visitor(), visitor({ deviceId: null })]) {
      expect(
        await other.api.getMyVotes({ categoryId: show.ranking.id }),
      ).toEqual([]);
    }
    expect(await voter.api.getMyVotes({ categoryId: show.normal.id })).toEqual(
      [],
    );
  });

  it("replaces the voter's whole previous ranking", async () => {
    await open(host, show.ranking.id);

    await rank("Dune", "Barbie");
    await rank("Oppenheimer", "Dune");

    expect(await votesOf(voter)).toEqual({
      "ranking:Oppenheimer": 1,
      "ranking:Dune": 2,
    });
  });

  it("rejects a ranking before the category opens", async () => {
    await expectError(rank("Dune", "Barbie"), "BAD_REQUEST");
    expect(await votesOf(voter)).toEqual({});
  });

  it("rejects a ranking in a category that isn't a ranking category", async () => {
    await open(host, show.normal.id);

    await expectError(
      voter.api.submitRanking({
        categoryId: show.normal.id,
        rankings: [{ nominationId: show.film("normal", "Dune").id, rank: 1 }],
      }),
      "BAD_REQUEST",
    );
  });

  it.each([
    ["too few nominations", () => rank("Dune")],
    ["too many nominations", () => rank("Dune", "Barbie", "Oppenheimer")],
    ["the same nomination twice", () => rank("Dune", "Dune")],
    [
      "a repeated rank",
      () =>
        submit([
          ["ranking", "Dune", 1],
          ["ranking", "Barbie", 1],
        ]),
    ],
    [
      "a rank outside 1 to rankingTop",
      () =>
        submit([
          ["ranking", "Dune", 1],
          ["ranking", "Barbie", 3],
        ]),
    ],
    [
      "a nomination from another category",
      () =>
        submit([
          ["ranking", "Dune", 1],
          ["normal", "Barbie", 2],
        ]),
    ],
  ])("rejects a ranking with %s", async (_, submitRanking) => {
    await open(host, show.ranking.id);

    await expectError(submitRanking(), "BAD_REQUEST");
    expect(await votesOf(voter)).toEqual({});
  });

  it("keeps a previous ranking when a new one is rejected", async () => {
    await open(host, show.ranking.id);
    await rank("Dune", "Barbie");

    await expectError(rank("Dune"), "BAD_REQUEST");

    expect(await votesOf(voter)).toEqual({
      "ranking:Dune": 1,
      "ranking:Barbie": 2,
    });
  });
});

describe("a ranking with fewer nominations than places", () => {
  /** A Top 5 with three films: voters rank all three */
  const topFive = async () => {
    const category = await show.addCategory({
      name: "Top Five",
      type: "RANKING",
      rankingTop: 5,
      sourceCategories: [],
    });
    const films = await Promise.all(
      ["Dune", "Barbie", "Oppenheimer"].map(name =>
        show.addNomination({ categoryId: category.id, name }),
      ),
    );
    await open(host, category.id);
    const rankFilms = (...picks: string[]) =>
      voter.api.submitRanking({
        categoryId: category.id,
        rankings: picks.map((name, i) => ({
          nominationId: films.find(f => f.name === name)!.id,
          rank: i + 1,
        })),
      });
    return { category, rankFilms };
  };

  it("takes a ranking of every nomination, scored as the places say", async () => {
    const { category, rankFilms } = await topFive();

    await rankFilms("Barbie", "Dune", "Oppenheimer");

    // 1st is worth 5 points, as in a full Top 5
    expect(
      scoresByName(
        (await host.api.getCategory({ id: category.id })).nominations,
      ),
    ).toEqual({ Barbie: 5, Dune: 4, Oppenheimer: 3 });
  });

  it("refuses a ranking of fewer than all of them", async () => {
    const { rankFilms } = await topFive();
    await expectError(rankFilms("Barbie", "Dune"), "BAD_REQUEST");
  });
});

describe("after the host reveals the category", () => {
  const closed = { message: "Voting has closed for this category." };

  it("rejects a new or changed vote and keeps the voter's vote", async () => {
    await open(host, show.normal.id);
    await voteFor("Dune");
    await reveal(host, show.normal.id);

    await expect(voteFor("Barbie")).rejects.toMatchObject(closed);
    await expect(voteFor("Barbie", visitor())).rejects.toMatchObject(closed);

    expect(await votesOf(voter)).toEqual({ "normal:Dune": null });
    expect(await testDb.vote.count()).toBe(1);
  });

  it("rejects a new ranking and keeps the voter's ranking", async () => {
    await open(host, show.ranking.id);
    await rank("Dune", "Barbie");
    await reveal(host, show.ranking.id);

    await expect(rank("Oppenheimer", "Dune")).rejects.toMatchObject(closed);

    expect(await votesOf(voter)).toEqual({
      "ranking:Dune": 1,
      "ranking:Barbie": 2,
    });
  });

  it("stays closed when the host reveals again from an out-of-date page", async () => {
    await open(host, show.normal.id);
    await reveal(host, show.normal.id);
    await reveal(host, show.normal.id);

    await expect(voteFor("Barbie")).rejects.toMatchObject(closed);
  });

  it("refuses votes and rankings once the host closes voting, before the reveal", async () => {
    await open(host, show.normal.id);
    await voteFor("Dune");
    await setStage(host, show.normal.id, "closed");
    await expect(voteFor("Barbie")).rejects.toMatchObject(closed);

    await open(host, show.ranking.id);
    await setStage(host, show.ranking.id, "closed");
    await expect(rank("Oppenheimer", "Dune")).rejects.toMatchObject(closed);

    expect(await votesOf(voter)).toEqual({ "normal:Dune": null });
  });

  it("stays closed when the results are hidden again, and takes votes once reopened", async () => {
    await open(host, show.normal.id);
    await reveal(host, show.normal.id);
    await setStage(host, show.normal.id, "closed");
    await expect(voteFor("Barbie")).rejects.toMatchObject(closed);

    await open(host, show.normal.id);
    await voteFor("Barbie");
    await open(host, show.ranking.id);
    await reveal(host, show.ranking.id);
    await open(host, show.ranking.id);
    await rank("Oppenheimer", "Dune");

    expect(await votesOf(voter)).toEqual({
      "normal:Barbie": null,
      "ranking:Oppenheimer": 1,
      "ranking:Dune": 2,
    });
  });
});

describe("the stages of the show", () => {
  const state = async (categoryId: string) => {
    const { isActive, votingClosed, revealed } =
      await testDb.category.findUniqueOrThrow({ where: { id: categoryId } });
    return { isActive, votingClosed, revealed };
  };

  it("put one category on the big screen at a time", async () => {
    await open(host, show.normal.id);
    await open(host, show.ranking.id);

    expect(await state(show.normal.id)).toMatchObject({ isActive: false });
    expect(await state(show.ranking.id)).toEqual({
      isActive: true,
      votingClosed: false,
      revealed: false,
    });
  });

  it("go from open to closed to revealed, and the same again from an out-of-date page", async () => {
    await open(host, show.normal.id);
    for (const stage of ["closed", "closed"] as const) {
      await setStage(host, show.normal.id, stage);
      expect(await state(show.normal.id)).toEqual({
        isActive: true,
        votingClosed: true,
        revealed: false,
      });
    }
    for (let i = 0; i < 2; i++) {
      await reveal(host, show.normal.id);
      expect(await state(show.normal.id)).toEqual({
        isActive: true,
        votingClosed: true,
        revealed: true,
      });
    }
  });

  it("keep a revealed category revealed when it leaves the big screen", async () => {
    await reveal(host, show.normal.id);
    await setStage(host, show.normal.id, "off");

    expect(await state(show.normal.id)).toEqual({
      isActive: false,
      votingClosed: true,
      revealed: true,
    });
  });

  it("refuse a step from an out-of-date page, rather than moving the category back", async () => {
    await open(host, show.normal.id);
    // Another device reveals it while this page still shows it as voting
    await reveal(host, show.normal.id);

    await expectError(
      host.api.setCategoryStage({
        id: show.normal.id,
        stage: "closed",
        from: "open",
      }),
      "CONFLICT",
    );
    expect(await state(show.normal.id)).toMatchObject({ revealed: true });
  });

  it("refuse to open voting in an aggregate", async () => {
    await expectError(setStage(host, show.aggregate.id, "open"), "BAD_REQUEST");
  });

  it("can reveal an aggregate straight away, putting it on the big screen", async () => {
    await open(host, show.normal.id);
    await reveal(host, show.aggregate.id);

    expect(await state(show.normal.id)).toMatchObject({ isActive: false });
    expect(await state(show.aggregate.id)).toMatchObject({
      isActive: true,
      revealed: true,
    });
  });
});

describe("scores", () => {
  it("count votes, ranking points and aggregate totals from the database", async () => {
    await open(host, show.normal.id);
    await voteFor("Dune");
    await voteFor("Dune", visitor());
    await open(host, show.ranking.id);
    await rank("Barbie", "Dune");

    const { categories } = await visitor().api.getSession({
      code: show.show.code,
    });
    const scores = Object.fromEntries(
      categories.map(c => [c.name, scoresByName(c.nominations)]),
    );

    expect(scores).toEqual({
      "Best Film": { Dune: 2, Barbie: 0, Oppenheimer: 0 },
      // Top 2: 1st = 2 points, 2nd = 1 point
      "Top Films": { Dune: 1, Barbie: 2, Oppenheimer: 0 },
      Overall: { Dune: 3, Barbie: 2, Oppenheimer: 0 },
    });
  });

  it("add up each ranked vote's points, as the votes in the database give them", async () => {
    await open(host, show.ranking.id);
    const rankings = [
      ["Dune", "Barbie"],
      ["Barbie", "Dune"],
      ["Barbie", "Oppenheimer"],
      ["Oppenheimer", "Dune"],
      ["Dune", "Oppenheimer"],
    ];
    for (const films of rankings) {
      await visitor().api.submitRanking({
        categoryId: show.ranking.id,
        rankings: films.map((film, i) => ({
          nominationId: show.film("ranking", film).id,
          rank: i + 1,
        })),
      });
    }
    // Every vote's points, from the votes themselves (top 2: 1st = 2 points, 2nd = 1)
    const votes = await testDb.vote.findMany({
      where: { nomination: { categoryId: show.ranking.id } },
      include: { nomination: { select: { name: true } } },
    });
    const eachVote: Record<string, number> = {
      Dune: 0,
      Barbie: 0,
      Oppenheimer: 0,
    };
    for (const vote of votes)
      eachVote[vote.nomination.name]! += 2 - vote.rank! + 1;

    const { categories } = await host.api.getSession({ code: show.show.code });
    const scoresOf = (id: string) =>
      scoresByName(categories.find(c => c.id === id)!.nominations);
    expect(eachVote).toEqual({ Dune: 6, Barbie: 5, Oppenheimer: 4 });
    expect(scoresOf(show.ranking.id)).toEqual(eachVote);
    // The aggregate adds them to the normal category's (no votes there)
    expect(scoresOf(show.aggregate.id)).toEqual(eachVote);
  });

  it("are the same for an aggregate loaded on its own", async () => {
    await open(host, show.normal.id);
    await voteFor("Dune");
    await open(host, show.ranking.id);
    await rank("Barbie", "Dune");
    const expected = { Dune: 2, Barbie: 2, Oppenheimer: 0 };

    const category = await visitor().api.getCategory({ id: show.aggregate.id });
    // On the big screen, which shows only revealed scores (and needs every source revealed)
    for (const id of [show.normal.id, show.ranking.id, show.aggregate.id]) {
      await reveal(host, id);
    }
    const { categories } = await visitor().api.getSession({
      code: show.show.code,
      bigScreen: true,
    });

    expect(scoresByName(category.nominations)).toEqual(expected);
    expect(categories.map(c => scoresByName(c.nominations))).toEqual([
      expected,
    ]);
  });

  it("take a fixed number of database operations, however many aggregates there are", async () => {
    let operations = 0;
    const counting = testDb.$extends({
      query: {
        $allOperations: ({ args, query }) => {
          operations++;
          return query(args);
        },
      },
    }) as unknown as typeof testDb;
    const countOperations = async (
      call: (api: Visitor["api"]) => Promise<unknown>,
    ) => {
      operations = 0;
      await call(visitor({ db: counting }).api);
      return operations;
    };
    for (const name of ["Overall 2", "Overall 3"]) {
      await show.addCategory({
        name,
        type: "AGGREGATE",
        sourceCategories: [show.normal.id, show.ranking.id],
      });
    }
    // On the big screen (an aggregate takes no votes, so it's never open)
    await setStage(host, show.aggregate.id, "closed");

    // The show with its categories, and its password to check access (in parallel);
    // aggregates are scored from sources loaded with the show, and the ranking category's
    // ranked votes are added up in one more query
    expect(
      await countOperations(api => api.getSession({ code: show.show.code })),
    ).toBe(3);
    // Only the active aggregate is loaded, so its sources' nominations take one more
    expect(
      await countOperations(api =>
        api.getSession({ code: show.show.code, bigScreen: true }),
      ),
    ).toBe(4);
    expect(
      await countOperations(api => api.getCategory({ id: show.aggregate.id })),
    ).toBe(3);
    // A category without rankings needs no more than itself
    expect(
      await countOperations(api => api.getCategory({ id: show.normal.id })),
    ).toBe(1);
    // The vote page's: one query, without scoring the aggregate
    expect(
      await countOperations(api =>
        api.getActiveCategory({ code: show.show.code }),
      ),
    ).toBe(1);
  });
});

describe("the vote page's show", () => {
  const seen = () => voter.api.getActiveCategory({ code: show.show.code });

  it("has the show's name and no category while none is on the big screen", async () => {
    expect(await seen()).toEqual({
      name: "Movie Awards",
      version: expect.any(Number) as number,
      category: null,
    });
  });

  it("has the category on the big screen and its nominations, without scores even once revealed", async () => {
    await open(host, show.normal.id);
    await voteFor("Dune");
    await reveal(host, show.normal.id);

    const { category } = await seen();
    expect(category).toMatchObject({
      id: show.normal.id,
      name: "Best Film",
      type: "NORMAL",
      isActive: true,
      votingClosed: true,
      revealed: true,
      aggregateOf: [{ id: show.aggregate.id, name: "Overall" }],
    });
    // Only these fields: no score, place or votes
    expect(category).not.toHaveProperty("_count");
    expect(
      [...(category?.nominations ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    ).toEqual(
      ["Barbie", "Dune", "Oppenheimer"].map(name => ({
        id: show.film("normal", name).id,
        name,
        description: null,
      })),
    );
  });

  it("is not found for a code no show has", async () => {
    await expectError(
      voter.api.getActiveCategory({ code: "ZZZZ" }),
      "NOT_FOUND",
    );
  });

  it("says when nobody has voted yet while voting is open, so phones know they haven't", async () => {
    const noVotesYet = async () => (await seen()).category?.noVotesYet;
    await open(host, show.normal.id);
    expect(await noVotesYet()).toBe(true);

    await voteFor("Dune", visitor());
    expect(await noVotesYet()).toBe(false);

    // Back on the big screen later, it still has its votes
    await open(host, show.ranking.id);
    expect(await noVotesYet()).toBe(true);
    await open(host, show.normal.id);
    expect(await noVotesYet()).toBe(false);

    await host.api.resetCategoryVotes({ categoryId: show.normal.id });
    expect(await noVotesYet()).toBe(true);
  });

  it("never says it once voting has closed, or for an aggregate", async () => {
    const noVotesYet = async () => (await seen()).category?.noVotesYet;
    await open(host, show.normal.id);
    await setStage(host, show.normal.id, "closed");
    expect((await seen()).category?.id).toBe(show.normal.id);
    expect(await noVotesYet()).toBe(false);
    await reveal(host, show.normal.id);
    expect(await noVotesYet()).toBe(false);

    await reveal(host, show.ranking.id);
    await reveal(host, show.aggregate.id);
    expect((await seen()).category?.id).toBe(show.aggregate.id);
    expect(await noVotesYet()).toBe(false);
  });
});

describe("an aggregate on the vote page", () => {
  it("has its results up only once every category it adds up is revealed", async () => {
    const { host, voter, show } = await votedShow();
    for (const id of [show.normal.id, show.ranking.id]) {
      await setStage(host, id, "closed");
      await reveal(host, id);
    }
    await reveal(host, show.aggregate.id);
    const shown = async () =>
      (await voter.api.getActiveCategory({ code: show.show.code })).category
        ?.revealed;
    expect(await shown()).toBe(true);

    // A source's results hidden again: the big screen shows the aggregate's as next, so do phones
    await setStage(host, show.normal.id, "closed");
    await setStage(host, show.aggregate.id, "revealed");
    expect(await shown()).toBe(false);
  });
});
