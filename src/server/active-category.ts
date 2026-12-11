import "server-only";

import { type Prisma, type PrismaClient } from "~/generated/prisma/client";
import { votingHasClosed } from "~/lib/stages";

/**
 * Categories in the show's running order. Positions only tie if code from before them added a
 * category: while the release that added them was building, or after a rollback. Age then keeps
 * the order stable, and the next move renumbers them.
 */
export const runningOrder = [
  { position: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
] satisfies Prisma.CategoryOrderByWithRelationInput[];

/**
 * What a voter's phone shows (`getActiveCategory`): the show's name and version, and the category
 * on the big screen with its nominations. Nothing per device and no scores, so every phone gets
 * the same, and the live events can push it to them all (event-hub.ts). Null if there's no such
 * show.
 *
 * `noVotesYet` says that voting is open and nobody had voted when this was read, so a phone that
 * sees the category open knows it has no votes of its own there without asking. It says no more
 * than the live count, which is public while voting is open.
 */
export const readActiveCategory = async (
  client: Pick<PrismaClient, "session" | "vote">,
  where: { code: string } | { id: string },
) => {
  const show = await client.session.findUnique({
    where,
    select: {
      name: true,
      version: true,
      categories: {
        // At most one is on the big screen
        where: { isActive: true },
        orderBy: runningOrder,
        take: 1,
        select: {
          id: true,
          name: true,
          description: true,
          type: true,
          rankingTop: true,
          isActive: true,
          votingClosed: true,
          revealed: true,
          sourceCategories: { select: { revealed: true } },
          aggregateOf: {
            orderBy: runningOrder,
            select: { id: true, name: true },
          },
          nominations: {
            orderBy: { createdAt: "asc" },
            select: { id: true, name: true, description: true },
          },
        },
      },
    },
  });
  if (!show) return null;
  const onScreen = show.categories[0];
  const about = { name: show.name, version: show.version };
  if (!onScreen) return { ...about, category: null };
  const { sourceCategories, ...category } = onScreen;
  // Only while voting is open, and by the first vote found, so it reads only this category's
  const noVotesYet =
    category.type !== "AGGREGATE" &&
    !votingHasClosed(category) &&
    !(await client.vote.findFirst({
      where: { nomination: { categoryId: category.id } },
      select: { id: true },
    }));
  return {
    ...about,
    category: {
      ...category,
      noVotesYet,
      // An aggregate's results are up only once every category it adds up is revealed, as the
      // big screen shows them
      revealed:
        category.revealed && sourceCategories.every(source => source.revealed),
    },
  };
};

export type ActiveCategory = NonNullable<
  Awaited<ReturnType<typeof readActiveCategory>>
>;
