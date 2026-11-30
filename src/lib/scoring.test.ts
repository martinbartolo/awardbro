import { describe, expect, it } from "vitest";

import {
  estimateVoters,
  getScoreLabel,
  rankingPlaces,
  type RevealOptions,
  scoreNomination,
  visibleScores,
} from "./scoring";

const normal = { type: "NORMAL", rankingTop: null } as const;
const image = { type: "IMAGE", rankingTop: null } as const;
const topThree = { type: "RANKING", rankingTop: 3 } as const;
const topFive = { type: "RANKING", rankingTop: 5 } as const;
const aggregate = { type: "AGGREGATE", rankingTop: null } as const;

/**
 * A nomination with one vote per rank given (null for a vote without a rank), with its ranked
 * votes added up as the database does
 */
const voted = (name: string, ...ranks: (number | null)[]) => {
  const ranked = ranks.filter(rank => rank !== null);
  return {
    name,
    _count: { votes: ranks.length },
    ranked: {
      count: ranked.length,
      rankSum: ranked.reduce((sum, rank) => sum + rank, 0),
    },
  };
};
const dune = (...ranks: (number | null)[]) => voted("Dune", ...ranks);

describe("scoreNomination in normal and image categories", () => {
  it.each([
    ["normal", normal],
    ["image", image],
  ])("counts 1 point per vote in %s categories", (_, category) => {
    expect(scoreNomination(category, dune(null, null, null))).toBe(3);
    expect(scoreNomination(category, dune())).toBe(0);
  });

  it("uses the vote count, without needing the ranked votes", () => {
    expect(
      scoreNomination(normal, {
        name: "Dune",
        _count: { votes: 4 },
        ranked: { count: 0, rankSum: 0 },
      }),
    ).toBe(4);
  });
});

describe("scoreNomination in ranking categories", () => {
  it("gives rankingTop points for 1st place, down to 1 point for last", () => {
    expect(
      [1, 2, 3].map(rank => scoreNomination(topThree, dune(rank))),
    ).toEqual([3, 2, 1]);
  });

  it("adds up the points of every vote", () => {
    // 1st (3) + 1st (3) + 2nd (2) + 3rd (1)
    expect(scoreNomination(topThree, dune(1, 1, 2, 3))).toBe(9);
  });

  it("gives nothing for votes without a rank", () => {
    expect(scoreNomination(topThree, dune(1, null))).toBe(3);
  });

  it("scores ranks outside the range as the formula gives", () => {
    // Saving a vote rejects these, so they only matter for old data
    expect(scoreNomination(topThree, dune(4))).toBe(0);
    expect(scoreNomination(topThree, dune(5))).toBe(-1);
  });

  it("gives the same points as adding up each vote's, for any ranks", () => {
    // Seeded, so a failure can be run again with the same input
    let seed = 58;
    const random = () =>
      ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let round = 0; round < 200; round++) {
      const rankingTop = 2 + Math.floor(random() * 9);
      const ranks = Array.from({ length: Math.floor(random() * 30) }, () =>
        random() < 0.2 ? null : 1 + Math.floor(random() * rankingTop),
      );
      const eachVote = ranks.reduce<number>(
        (sum, rank) => (rank ? sum + rankingTop - rank + 1 : sum),
        0,
      );
      expect(
        scoreNomination({ type: "RANKING", rankingTop }, dune(...ranks)),
        JSON.stringify({ rankingTop, ranks }),
      ).toBe(eachVote);
    }
  });

  it("counts 1 point per vote when rankingTop is missing", () => {
    const category = { type: "RANKING", rankingTop: null } as const;
    expect(scoreNomination(category, dune(1, 2))).toBe(2);
  });
});

describe("scoreNomination in aggregate categories", () => {
  const sources = [
    { ...voted("Dune", null, null), category: normal }, // 2
    { ...voted("Dune", 1, 3), category: topThree }, // 3 + 1
    { ...voted("Dune", 2), category: topFive }, // 4
    { ...voted("Barbie", null), category: normal }, // 1
    { ...voted("Barbie", 1, 1), category: topFive }, // 10
    { ...voted("Oppenheimer", 2), category: topThree }, // 2
  ];
  const score = (name: string) =>
    scoreNomination(aggregate, voted(name), sources);

  it("adds the scores of the source nominations with the same name", () => {
    expect(score("Dune")).toBe(10);
    expect(score("Barbie")).toBe(11);
  });

  it("scores a name found in only some sources by those sources", () => {
    expect(score("Oppenheimer")).toBe(2);
  });

  it("scores a name found in no source as 0", () => {
    expect(score("Poor Things")).toBe(0);
    expect(scoreNomination(aggregate, dune())).toBe(0);
  });

  it("matches names exactly", () => {
    expect(score("dune")).toBe(0);
  });
});

describe("estimateVoters", () => {
  it("adds up the votes in other categories", () => {
    expect(estimateVoters(normal, [3, 0, 2])).toBe(5);
    expect(estimateVoters(aggregate, [4, 1])).toBe(5);
  });

  it.each([
    // [rankingTop, points per ballot]
    [2, 3],
    [3, 6],
    [10, 55],
  ])(
    "divides the points by the %i + … + 1 = %i a ballot hands out",
    (rankingTop, perBallot) => {
      const category = { type: "RANKING", rankingTop } as const;
      // One score per nomination, as many as the places
      const scores = Array.from({ length: rankingTop }, (_, i) =>
        i === 0 ? perBallot * 4 : 0,
      );
      expect(estimateVoters(category, scores)).toBe(4);
    },
  );

  it("rounds to the nearest whole voter", () => {
    // 2 full top-3 ballots (12 points) plus 1 point
    expect(estimateVoters(topThree, [10, 3, 0])).toBe(2);
  });

  it("counts a ballot as every nomination when there are fewer than the places", () => {
    // A top 3 with two nominations: each ballot hands out 3 + 2 = 5 points
    expect(estimateVoters(topThree, [30, 20])).toBe(10);
  });

  it("counts nothing for a category without nominations", () => {
    expect(estimateVoters(topThree, [])).toBe(0);
  });
});

describe("getScoreLabel", () => {
  it.each([
    ["NORMAL", 1, "vote"],
    ["NORMAL", 0, "votes"],
    ["IMAGE", 2, "votes"],
    ["RANKING", 1, "point"],
    ["RANKING", 12, "points"],
  ] as const)("labels %s with %i as %s", (type, count, label) => {
    expect(
      getScoreLabel({ type, rankingTop: 3, sourceCategories: [] }, count),
    ).toBe(label);
  });

  // Matches scoreNomination, which counts plain votes for a ranking category without a top N
  it("labels a ranking category without a top N as votes", () => {
    expect(
      getScoreLabel(
        { type: "RANKING", rankingTop: null, sourceCategories: [] },
        2,
      ),
    ).toBe("votes");
  });

  it.each([
    ["only normal and image sources", ["NORMAL", "IMAGE"], 5, "votes"],
    ["a ranking source", ["NORMAL", "RANKING"], 3, "points"],
    ["a ranking source, with 1", ["RANKING"], 1, "point"],
  ] as const)("labels an aggregate with %s", (_, sources, count, label) => {
    const sourceCategories = sources.map(type => ({ type, rankingTop: 3 }));
    expect(
      getScoreLabel(
        { type: "AGGREGATE", rankingTop: null, sourceCategories },
        count,
      ),
    ).toBe(label);
  });
});

describe("visibleScores", () => {
  const reveal = (options: Partial<RevealOptions> = {}): RevealOptions => ({
    revealed: true,
    winnerOnly: false,
    hideVoteCounts: false,
    ...options,
  });
  const shown = (
    options: Partial<RevealOptions> | "all",
    ...scores: number[]
  ) =>
    visibleScores(options === "all" ? "all" : reveal(options), scores).map(
      ({ score, place }) => [score, place],
    );

  it("places the highest score first, with ties sharing a place and no place for 0", () => {
    expect(shown({}, 12, 3, 12, 0, 7)).toEqual([
      [12, 1],
      [3, 3],
      [12, 1],
      [0, null],
      [7, 2],
    ]);
  });

  it("shows hosts every score, even before the reveal or with the options", () => {
    expect(shown("all", 5, 3, 0)).toEqual([
      [5, 1],
      [3, 2],
      [0, null],
    ]);
  });

  it("shows nothing before the reveal", () => {
    expect(shown({ revealed: false }, 5, 3, 0)).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ]);
  });

  it("shows only the winners with winnerOnly, ties included", () => {
    expect(shown({ winnerOnly: true }, 5, 3, 5, 0)).toEqual([
      [5, 1],
      [null, null],
      [5, 1],
      [null, null],
    ]);
  });

  it("shows only the places with hideVoteCounts", () => {
    expect(shown({ hideVoteCounts: true }, 12, 3, 0)).toEqual([
      [null, 1],
      [null, 2],
      [null, null],
    ]);
  });

  it("combines winnerOnly and hideVoteCounts", () => {
    expect(
      shown({ winnerOnly: true, hideVoteCounts: true }, 12, 3, 12),
    ).toEqual([
      [null, 1],
      [null, null],
      [null, 1],
    ]);
  });

  it("has no winner when nobody voted", () => {
    expect(shown({ winnerOnly: true }, 0, 0)).toEqual([
      [null, null],
      [null, null],
    ]);
  });
});

describe("rankingPlaces", () => {
  it("is the places, or every nomination when there are fewer", () => {
    expect(rankingPlaces(3, 5)).toBe(3);
    expect(rankingPlaces(3, 3)).toBe(3);
    expect(rankingPlaces(3, 2)).toBe(2);
    expect(rankingPlaces(3, 0)).toBe(0);
  });
});
