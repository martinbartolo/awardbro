"use client";

import { useState } from "react";

import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";

import { AddCategory } from "~/app/components/add-category-form";
import { AddNomination } from "~/app/components/add-nomination-form";
import {
  DeleteCategoryButton,
  ResetCategoryVotesButton,
} from "~/app/components/category-actions";
import {
  CategoryEditor,
  EditCategoryButton,
} from "~/app/components/category-editor";
import { CategoryStageBadge } from "~/app/components/category-fields";
import { CategoryTypeBadge } from "~/app/components/category-type";
import { MoveCategoryButtons } from "~/app/components/move-category-buttons";
import { NominationItem } from "~/app/components/nomination-item";
import { DangerZone, RunShowCard } from "~/app/components/show-controls";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { useHostShow } from "~/lib/hooks/useHostShow";
import { showsPictures } from "~/lib/images";
import {
  earnsRankingPoints,
  getScoreLabel,
  rankingPlaces,
} from "~/lib/scoring";
import { listFormat } from "~/lib/utils";
import { type RouterOutputs } from "~/trpc/react";

type Session = RouterOutputs["award"]["getSession"];

/**
 * The manage page's show: its categories and nominations, kept up to date from the show's live
 * events (changes made on the run view or another device), with every action showing straight
 * away (useShowChange).
 */
export function ManageShow({
  code,
  initialSession,
}: {
  code: string;
  initialSession: Session;
}) {
  // The scores of awards not revealed yet stay hidden until asked for: this page may be on a
  // laptop the room can see
  const [showScores, setShowScores] = useState(false);
  // Not every vote: scores here follow host actions
  const session = useHostShow(code, initialSession, { liveCounts: false });

  // The categories an aggregate can add up
  const sourceOptions = session.categories
    .filter(c => c.type !== "AGGREGATE")
    .map(({ id, name }) => ({ id, name }));

  return (
    <main className="bg-background text-foreground min-h-screen">
      {/* One working column: the show's setup reads top to bottom, in running order */}
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="mb-6 flex items-start gap-3 px-1">
          <div className="min-w-0 flex-1">
            <h1 className="text-foreground text-3xl font-bold text-balance sm:text-4xl">
              {session.name}
            </h1>
            <p className="text-muted-foreground mt-1">Set up your show</p>
          </div>
          {/* Centred on the name's first line (its line height) */}
          <div className="flex h-9 shrink-0 items-center sm:h-10">
            <ThemeToggle />
          </div>
        </header>

        <RunShowCard
          code={code}
          sessionId={session.id}
          screenTheme={session.screenTheme}
        />

        <div className="space-y-8">
          {/* Categories in running order, then adding one at the end */}
          <section aria-labelledby="categories" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-1">
              <div>
                <h2
                  id="categories"
                  className="text-foreground text-2xl font-bold"
                >
                  Categories
                </h2>
                <p className="text-muted-foreground text-sm">
                  {session.categories.length === 0
                    ? "Each one is an award. Add the first one."
                    : "Each one is an award, in the order they're presented."}
                </p>
              </div>
              {session.categories.some(c => !c.revealed) && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={showScores}
                  onClick={() => setShowScores(shown => !shown)}
                  className="-mr-2"
                >
                  {showScores ? <EyeSlashIcon /> : <EyeIcon />}
                  {showScores ? "Hide scores" : "Show scores"}
                </Button>
              )}
            </div>
            {session.categories.map((category, index) => (
              <Card
                key={category.id}
                role="region"
                aria-label={category.name}
                className="shadow-soft rounded-panel overflow-hidden border-0"
              >
                <CardHeader className="border-border border-b p-4 sm:p-5">
                  <CategoryEditor
                    category={{
                      id: category.id,
                      name: category.name,
                      description: category.description,
                      type: category.type,
                      rankingTop: category.rankingTop,
                      sourceCategoryIds: category.sourceCategories.map(
                        s => s.id,
                      ),
                      // Hosts get every score, and any vote gives a nomination one
                      hasVotes: category.nominations.some(n => !!n.score),
                    }}
                    sourceOptions={sourceOptions}
                  >
                    {/* Setting it up on the left, running it on the right (or below, on a phone) */}
                    {/* Below 400px the actions go under the title, so it keeps the width */}
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      <MoveCategoryButtons
                        categoryId={category.id}
                        categoryName={category.name}
                        index={index}
                        count={session.categories.length}
                      />
                      {/* The badges centred on the name: a pill on its baseline looks low */}
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <span className="text-xl">{category.name}</span>
                        <CategoryTypeBadge
                          type={category.type}
                          rankingTop={category.rankingTop}
                        />
                        {/* Where it is in the show, once it has started */}
                        <CategoryStageBadge category={category} />
                      </div>
                      <div className="flex shrink-0 gap-1 max-[399px]:w-full max-[399px]:justify-end">
                        {/* An aggregate takes no votes of its own */}
                        {category.type !== "AGGREGATE" && (
                          <ResetCategoryVotesButton categoryId={category.id} />
                        )}
                        <EditCategoryButton />
                        <DeleteCategoryButton categoryId={category.id} />
                      </div>
                    </CardTitle>
                    {/* Under the title, past the move buttons (their width and gap) */}
                    {category.description && (
                      <p className="text-muted-foreground pl-12 text-sm sm:pl-10">
                        {category.description}
                      </p>
                    )}
                    {category.type === "AGGREGATE" && (
                      <p className="text-muted-foreground pl-12 text-sm sm:pl-10">
                        Adds up{" "}
                        {listFormat.format(
                          category.sourceCategories.map(s => s.name),
                        )}
                        .
                      </p>
                    )}
                    {/* Voters rank every nomination then (rankingPlaces), so it still works */}
                    {earnsRankingPoints(category) &&
                      category.nominations.length > 0 &&
                      rankingPlaces(
                        category.rankingTop,
                        category.nominations.length,
                      ) < category.rankingTop && (
                        <p className="text-muted-foreground pl-12 text-sm sm:pl-10">
                          Voters rank {category.nominations.length} instead of{" "}
                          {category.rankingTop} until it has{" "}
                          {category.rankingTop} nominations.
                        </p>
                      )}
                  </CategoryEditor>
                </CardHeader>
                <CardContent className="p-0 pb-3">
                  {category.nominations.length > 0 ? (
                    <ul className="divide-border divide-y">
                      {category.nominations.map(nomination => (
                        <NominationItem
                          key={nomination.id}
                          nomination={nomination}
                          categoryType={category.type}
                          isImage={showsPictures(category)}
                          // Hosts get every score; until an award is revealed, only on request
                          score={
                            category.revealed || showScores
                              ? `${nomination.score ?? 0} ${getScoreLabel(category, nomination.score ?? 0)}`
                              : ""
                          }
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground px-4 py-3 text-sm sm:px-5">
                      {category.type === "AGGREGATE"
                        ? "Its nominations appear here as they're added to the categories it adds up."
                        : "No nominations yet."}
                    </p>
                  )}
                  {/* An aggregate's nominations are copies of its sources' */}
                  {category.type !== "AGGREGATE" && (
                    // The button's icon on the card's inset, with the names (-ml-2.5, its padding)
                    <div className="px-4 pt-1 sm:px-5 [&>button]:-ml-2.5">
                      <AddNomination
                        categoryId={category.id}
                        categoryType={category.type}
                        isEmpty={category.nominations.length === 0}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
            <AddCategory sessionId={session.id} sourceOptions={sourceOptions} />
          </section>

          <DangerZone sessionId={session.id} name={session.name} />
        </div>
      </div>
    </main>
  );
}
