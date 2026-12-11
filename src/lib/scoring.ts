import { type CategoryType } from "~/generated/prisma/enums";

export type ScoredCategory = { type: CategoryType; rankingTop: number | null };
/** A nomination's votes that have a rank: how many, and their ranks added up */
export type RankedVotes = { count: number; rankSum: number };
export const NO_RANKED_VOTES: RankedVotes = { count: 0, rankSum: 0 };

/**
 * A nomination as loaded for scoring: how many votes it has, and, in a ranking category, its
 * ranked votes added up (by the database, so the votes themselves aren't loaded)
 */
export type ScoredNomination = {
  name: string;
  _count: { votes: number };
  ranked: RankedVotes;
};
/** A nomination in one of an aggregate category's source categories */
export type SourceNomination = ScoredNomination & { category: ScoredCategory };

/** Whether a category's votes earn ranking points (a ranking category without a top N counts votes) */
export const earnsRankingPoints = (
  category: ScoredCategory,
): category is ScoredCategory & { rankingTop: number } =>
  category.type === "RANKING" && !!category.rankingTop;

/**
 * How many nominations a voter ranks: the category's places, or all its nominations when it has
 * fewer, so a Top 3 with two nominations can still be voted on. Points don't change: 1st place is
 * worth `rankingTop` however many are ranked.
 */
export const rankingPlaces = (rankingTop: number, nominationCount: number) =>
  Math.min(rankingTop, nominationCount);

/** Points for one ranking vote: 1st place = rankingTop points, 2nd = rankingTop − 1, … */
const calculatePoints = (rank: number, rankingTop: number) =>
  rankingTop - rank + 1;

/**
 * The points some votes earn: in a ranking category the ranked ones (`ranked`), each by its rank
 * (`calculatePoints`), and votes without a rank earn nothing. Adding up `rankingTop − rank + 1`
 * over them is `count × (rankingTop + 1) − the sum of their ranks`, so the count and the sum are
 * all it needs. In every other category each vote (`votes`) is 1 point.
 */
export const pointsOf = (
  category: ScoredCategory,
  votes: number,
  ranked: RankedVotes,
) =>
  earnsRankingPoints(category)
    ? ranked.count * (category.rankingTop + 1) - ranked.rankSum
    : votes;

/** A nomination's score from its own votes */
const scoreVotes = (category: ScoredCategory, nomination: ScoredNomination) =>
  pointsOf(category, nomination._count.votes, nomination.ranked);

/**
 * A nomination's score. In an aggregate category it's the sum of the scores of the source
 * nominations with the same name; `sourceNominations` may hold other names too. In every other
 * category it comes from the nomination's own votes.
 */
export function scoreNomination(
  category: ScoredCategory,
  nomination: ScoredNomination,
  sourceNominations: SourceNomination[] = [],
): number {
  if (category.type !== "AGGREGATE") return scoreVotes(category, nomination);

  return sourceNominations
    .filter(source => source.name === nomination.name)
    .reduce((sum, source) => sum + scoreVotes(source.category, source), 0);
}

/**
 * How many people voted in a category, from its nominations' scores (one per nomination). In a
 * ranking category every ballot hands out the same points (rankingTop + rankingTop − 1 + … for
 * each place ranked: every nomination, if there are fewer than the places), so this is an
 * estimate.
 */
export const estimateVoters = (category: ScoredCategory, scores: number[]) =>
  votersFromPoints(
    category,
    scores.reduce((sum, score) => sum + score, 0),
    scores.length,
  );

/**
 * Whether a category's live count of voters (`estimatedVoters`) is hidden from someone. It's
 * public while voting is open, until the reveal. After it, the total next to masked scores would
 * give hidden ones away (a loser's score is the total minus the winner's), so only those who see
 * every score get it. An aggregate's would mix votes and points, so it has none.
 */
export const hidesVoterCount = (
  category: ScoredCategory & { revealed: boolean },
  canSeeAllScores: boolean,
) => category.type === "AGGREGATE" || (!canSeeAllScores && category.revealed);

/**
 * How many people voted in a category from all its points (votes, outside a ranking) and its
 * number of nominations: `estimateVoters` without scoring each nomination, for the live count
 * (live-count.ts)
 */
export function votersFromPoints(
  category: ScoredCategory,
  total: number,
  nominationCount: number,
): number {
  const { rankingTop } = category;
  if (category.type !== "RANKING" || !rankingTop) return total;

  let pointsPerBallot = 0;
  const places = rankingPlaces(rankingTop, nominationCount);
  if (places === 0) return 0;
  for (let rank = 1; rank <= places; rank++) {
    pointsPerBallot += calculatePoints(rank, rankingTop);
  }
  return Math.round(total / pointsPerBallot);
}

/** A category with its sources' types, enough to know what its scores count */
export type LabelledCategory = ScoredCategory & {
  sourceCategories: ScoredCategory[];
};

/**
 * "points" or "votes" for a nomination's score. Ranking scores are points, and so are an
 * aggregate's when any of its sources is a ranking category: one ranking can give a nomination
 * several points.
 */
export const getScoreLabel = (category: LabelledCategory, count: number) => {
  const isPoints =
    earnsRankingPoints(category) ||
    (category.type === "AGGREGATE" &&
      category.sourceCategories.some(earnsRankingPoints));
  if (isPoints) return count === 1 ? "point" : "points";
  return count === 1 ? "vote" : "votes";
};

/** What a category shows once it's revealed */
export type RevealOptions = {
  revealed: boolean;
  winnerOnly: boolean;
  hideVoteCounts: boolean;
};

/**
 * What a category reveals to someone who can't manage the show. An aggregate is made of its
 * sources' scores, so it reveals no more than they do: nothing until every source is revealed,
 * only the order if any source hides its counts or shows only its winner, and only its winners
 * if any source shows only its winner. Otherwise its own
 * totals minus one source's would give another source's hidden scores.
 */
export const revealOptions = (
  category: RevealOptions & {
    type: CategoryType;
    sourceCategories: RevealOptions[];
  },
): RevealOptions =>
  category.type !== "AGGREGATE"
    ? // Only the options: the category itself carries its nominations' votes
      {
        revealed: category.revealed,
        winnerOnly: category.winnerOnly,
        hideVoteCounts: category.hideVoteCounts,
      }
    : {
        revealed:
          category.revealed &&
          category.sourceCategories.every(source => source.revealed),
        winnerOnly:
          category.winnerOnly ||
          category.sourceCategories.some(source => source.winnerOnly),
        hideVoteCounts:
          category.hideVoteCounts ||
          category.sourceCategories.some(
            source => source.hideVoteCounts || source.winnerOnly,
          ),
      };

/** A nomination's score as someone sees it */
export type VisibleScore = {
  /** Its votes, or points in ranking and aggregate categories. Null when it's hidden. */
  score: number | null;
  /**
   * 1 for the highest score, 2 for the next one, and so on; ties share a place. Null for a
   * nomination without votes (or points), and when it's hidden.
   */
  place: number | null;
};

/** Each score's place: 1 for the highest, 2 for the next different one, …, and none for 0 */
const placesOf = (scores: number[]) => {
  const distinct = [...new Set(scores.filter(score => score > 0))].sort(
    (a, b) => b - a,
  );
  return scores.map(score => (score > 0 ? distinct.indexOf(score) + 1 : null));
};

/**
 * The nominations' scores as someone sees them. Hosts (`"all"`) see every score. Everyone else
 * sees what the category reveals:
 * - before the reveal, nothing;
 * - with `winnerOnly`, only the winners;
 * - with `hideVoteCounts`, only the places, without the scores.
 */
export const visibleScores = (
  shown: RevealOptions | "all",
  scores: number[],
): VisibleScore[] => {
  const places = placesOf(scores);
  return scores.map((score, i) => {
    const place = places[i] ?? null;
    if (shown === "all") return { score, place };
    if (!shown.revealed || (shown.winnerOnly && place !== 1)) {
      return { score: null, place: null };
    }
    return { score: shown.hideVoteCounts ? null : score, place };
  });
};
