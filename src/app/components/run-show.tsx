"use client";

import { useEffect, useRef, useState } from "react";

import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  CrownSimpleIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { CategoryTypeBadge } from "~/app/components/category-type";
import { ShapeMark, ShapeMarks } from "~/app/components/shape-marks";
import { StageStepper } from "~/app/components/stage-stepper";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { Label } from "~/components/ui/label";
import { useWakeLock } from "~/lib/hooks/useBigScreen";
import { useHostShow } from "~/lib/hooks/useHostShow";
import { useShowChange } from "~/lib/hooks/useShowChange";
import { resultDescription } from "~/lib/images";
import { showPaths } from "~/lib/join";
import { getScoreLabel, revealOptions, visibleScores } from "~/lib/scoring";
import { updateCategory } from "~/lib/show-changes";
import {
  AGGREGATE_STAGES,
  applyStage,
  isWaiting,
  type ServerStage,
  STAGE_HINTS,
  stageLabel,
  stageOf,
  stepsFor,
  VOTING_STAGES,
} from "~/lib/stages";
import { cn, getOrdinal } from "~/lib/utils";
import { type RouterOutputs, useTRPC } from "~/trpc/react";

type Session = RouterOutputs["award"]["getSession"];
type Category = Session["categories"][number];
type RevealOptions = { hideVoteCounts?: boolean; winnerOnly?: boolean };

/**
 * The host's controls during the show, one category at a time in the running order: open voting,
 * close it, reveal the winner, then on to the next. One main button takes the next step. Two
 * columns on a laptop (the category, and the running order beside it), one on a phone, so the
 * host can run the show from beside the big screen.
 */
export function RunShow({
  code,
  initialSession,
}: {
  code: string;
  initialSession: Session;
}) {
  const trpc = useTRPC();
  // Changes made on another device, and each vote for the live count (useLiveVoters)
  const session = useHostShow(code, initialSession, { liveCounts: true });
  const { categories } = session;

  // The category the host picked from the running order, if any
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Otherwise the one on the big screen, or the next one to reveal
  const onScreen = categories.find(c => c.isActive);
  const current =
    categories.find(c => c.id === selectedId) ??
    onScreen ??
    nextToReveal(categories);
  // A step took the focused button away (it changed, or Next moved on): focus the next one
  const refocusRef = useRef(false);
  // The host's phone stays awake between awards
  useWakeLock();

  const showChange = useShowChange();
  const setStage = useMutation(
    trpc.award.setCategoryStage.mutationOptions(
      showChange(
        (categories, { id, stage }: { id: string; stage: ServerStage }) =>
          applyStage(categories, id, stage),
      ),
    ),
  );
  const setOptions = useMutation(
    trpc.award.setRevealOptions.mutationOptions(
      showChange(
        (categories, { id, ...options }: { id: string } & RevealOptions) =>
          updateCategory(categories, id, c => ({ ...c, ...options })),
      ),
    ),
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:py-8">
      {/* On a phone the links go under the show's name, so the name is never cut short */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-balance">{session.name}</h1>
          <p className="text-muted-foreground text-sm">
            Running the show · Room{" "}
            <span className="text-foreground font-bold tracking-wide">
              {code}
            </span>
          </p>
        </div>
        <nav className="-ml-3 flex flex-wrap items-center gap-1 sm:ml-0">
          <Button asChild variant="ghost" size="sm">
            <Link href={showPaths.manage(code)}>
              <ArrowLeftIcon />
              Setup
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={showPaths.present(code)} target="_blank">
              Big screen
              <ArrowSquareOutIcon />
            </Link>
          </Button>
          <ThemeToggle />
        </nav>
      </header>

      {/* Where the show is, said when it changes (the card itself is replaced on Next) */}
      <p className="sr-only" aria-live="polite">
        {current ? `${current.name}: ${stageLabel(current)}` : ""}
      </p>

      {/* On a phone the main button is pinned to the bottom: room under the running order */}
      <div className="mt-5 grid gap-5 pb-28 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6 lg:pb-0">
        {categories.length === 0 ? (
          <QuietPanel title="No awards yet" className="lg:col-span-2">
            Add the show&apos;s categories on the setup page.
          </QuietPanel>
        ) : current ? (
          <CurrentCategory
            key={current.id}
            category={current}
            categories={categories}
            isBusy={setStage.isPending || setOptions.isPending}
            refocusRef={refocusRef}
            onScreen={onScreen}
            // Picked from the running order while another award is still being voted on: the
            // way back to it comes first, so the big button can't end that vote by mistake
            liveElsewhere={
              onScreen &&
              onScreen.id !== current.id &&
              (stageOf(onScreen) === "open" || stageOf(onScreen) === "closed")
                ? onScreen
                : undefined
            }
            onBack={() => {
              refocusRef.current = true;
              setSelectedId(null);
            }}
            onStage={stage => {
              refocusRef.current = true;
              // On to whatever is on the big screen next (or the next to reveal), or back to the
              // category the host picked if the step fails
              const picked = selectedId;
              setSelectedId(null);
              setStage.mutate(
                {
                  id: current.id,
                  stage,
                  // So a step from an out-of-date page is refused, not undone
                  from: stageOf(current),
                },
                { onError: () => setSelectedId(picked) },
              );
            }}
            onOptions={options =>
              setOptions.mutate({ id: current.id, ...options })
            }
          />
        ) : (
          <QuietPanel title="That's the show!">
            Every category has been revealed.
          </QuietPanel>
        )}

        {categories.length > 0 && (
          <aside
            aria-labelledby="running-order"
            className="bg-muted rounded-panel self-start p-3 sm:p-4"
          >
            <h2
              id="running-order"
              className="text-muted-foreground px-2 pt-1 pb-2 text-sm font-semibold"
            >
              Running order
            </h2>
            <ol className="space-y-1">
              {categories.map((category, index) => {
                const isCurrent = category.id === current?.id;
                return (
                  <li key={category.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(category.id)}
                      aria-current={isCurrent ? "step" : undefined}
                      className={cn(
                        "focus-visible:ring-ring rounded-inner flex w-full items-baseline gap-3 px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
                        isCurrent ? "bg-card shadow-soft" : "hover:bg-card/60",
                      )}
                    >
                      {/* Centred on the name's first line (h-6, its line height) */}
                      <span className="flex h-6 shrink-0 items-center self-start">
                        <ShapeMark index={index} />
                      </span>
                      <span
                        className={cn(
                          "min-w-0 flex-1 leading-snug",
                          isCurrent ? "font-semibold" : "font-medium",
                        )}
                      >
                        {category.name}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-xs",
                          isCurrent
                            ? "text-primary font-semibold"
                            : "text-muted-foreground",
                        )}
                      >
                        {stageLabel(category)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}
      </div>
    </div>
  );
}

/** The category the host is on: where it is, and the buttons for its next step */
function CurrentCategory({
  category,
  categories,
  isBusy,
  refocusRef,
  onScreen,
  liveElsewhere,
  onBack,
  onStage,
  onOptions,
}: {
  category: Category;
  categories: Category[];
  isBusy: boolean;
  /** Set when a step was taken, so the next step's button takes the focus */
  refocusRef: React.RefObject<boolean>;
  /** The category on the big screen, if any */
  onScreen?: Category;
  /** Another category on the big screen that's being voted on, or waiting for its reveal */
  liveElsewhere?: Category;
  onBack: () => void;
  onStage: (stage: ServerStage) => void;
  onOptions: (options: RevealOptions) => void;
}) {
  const stage = stageOf(category);
  const isAggregate = category.type === "AGGREGATE";
  const isVoting = !isAggregate && (stage === "open" || stage === "closed");
  const voters = useLiveVoters(category, isVoting);
  const steps = stepsFor({
    stage,
    isAggregate,
    voters,
    next: nextToReveal(categories.filter(c => c.id !== category.id))?.name,
    unrevealedSources: category.sourceCategories
      .filter(source => !source.revealed)
      .map(source => source.name),
    onScreen: onScreen?.id === category.id ? undefined : onScreen?.name,
  });
  // With an award live on the big screen, this one's step is the quiet one: it would end that
  const primary = liveElsewhere ? null : steps.primary;
  const others =
    liveElsewhere && steps.primary
      ? [steps.primary, ...steps.others]
      : steps.others;
  // A category that's done shows as revealed in the stepper, and an aggregate's hidden results
  // (it has no voting to close) as not revealed yet
  const shownStage =
    stage === "done"
      ? "revealed"
      : isAggregate && stage === "closed"
        ? "ready"
        : stage;
  const stages = isAggregate ? AGGREGATE_STAGES : VOTING_STAGES;

  // After a step, the focus goes to the next one (or the heading) rather than the page's start
  const heading = useRef<HTMLHeadingElement>(null);
  const firstAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!refocusRef.current) return;
    refocusRef.current = false;
    const focused = document.activeElement;
    if (focused && focused !== document.body) return;
    (firstAction.current ?? heading.current)?.focus();
  }, [refocusRef, category.id, stage]);

  // While a step is saving, its buttons wait: aria-disabled rather than disabled, so the focused
  // one keeps the focus. The reveal options don't: each sets its own value, so a second one ticked
  // while the first is saving is saved too, rather than lost
  const take = (next: ServerStage) => {
    if (!isBusy) onStage(next);
  };
  // The main button: back to the award that's live, or this one's next step
  const main = liveElsewhere
    ? {
        label: (
          <>
            <ArrowLeftIcon weight="bold" />
            Back to {liveElsewhere.name}
          </>
        ),
        onClick: onBack,
        disabled: false,
      }
    : primary && {
        label: primary.label,
        onClick: () => take(primary.stage),
        disabled: primary.disabled,
      };

  return (
    <section
      aria-labelledby="current-category"
      // Its own height, not the running order's beside it: a long show's would push the main
      // button below the screen
      className="bg-card rounded-panel flex flex-col p-5 sm:p-7 lg:min-h-[32rem] lg:self-start lg:p-9"
    >
      {/* The type badge centred on the title: a pill on its baseline looks low */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2
          ref={heading}
          id="current-category"
          tabIndex={-1}
          className="text-3xl leading-tight font-bold text-balance outline-none lg:text-4xl"
        >
          {category.name}
        </h2>
        <CategoryTypeBadge
          type={category.type}
          rankingTop={category.rankingTop}
        />
      </div>
      <p className="text-muted-foreground mt-2 font-medium">
        Award {categories.indexOf(category) + 1} of {categories.length}
      </p>

      {/* Where the category is, along the track of its stages */}
      <StageStepper stages={stages} current={shownStage} className="mt-6" />

      {isVoting && (
        <div
          className="bg-muted rounded-inner mt-6 flex flex-wrap items-baseline gap-x-3 px-6 py-5"
          aria-live="polite"
          aria-atomic
        >
          <span className="text-6xl leading-none font-bold tabular-nums">
            {voters}
          </span>
          <span className="text-muted-foreground text-lg">
            {voters === 1 ? "person has" : "people have"} voted
          </span>
        </div>
      )}

      {(stage === "revealed" || stage === "done") && (
        <Results category={category} />
      )}

      <p className="text-muted-foreground mt-5 max-w-prose text-lg leading-snug">
        {isAggregate && stage === "ready"
          ? "No voting here. This adds up earlier awards."
          : isAggregate && stage === "closed"
            ? "Results hidden. Reveal them again when you're ready."
            : STAGE_HINTS[stage]}
      </p>
      {liveElsewhere ? (
        <Warning>
          {liveElsewhere.name} is on the big screen
          {stageOf(liveElsewhere) === "open"
            ? " with voting open"
            : ", waiting for its reveal"}
          . {others[0]?.label ?? "A step here"} takes it off.
        </Warning>
      ) : (
        <>
          {steps.notes.map(note => (
            <p key={note} className="text-foreground mt-2 max-w-prose">
              {note}
            </p>
          ))}
          {steps.warning && <Warning>{steps.warning}</Warning>}
        </>
      )}

      {steps.showOptions && !liveElsewhere && (
        <fieldset className="mt-5 space-y-3">
          <legend className="mb-3 font-semibold">The reveal shows</legend>
          <RevealOption
            id="hide-vote-counts"
            label="Hide vote counts"
            description="The order without numbers."
            checked={category.hideVoteCounts}
            onChange={hideVoteCounts => onOptions({ hideVoteCounts })}
          />
          <RevealOption
            id="winner-only"
            label="Winner only"
            description="Only first place."
            checked={category.winnerOnly}
            onChange={winnerOnly => onOptions({ winnerOnly })}
          />
          {isAggregate && (
            <p className="text-muted-foreground text-sm">
              The options of the categories it adds up apply too.
            </p>
          )}
          {stage === "revealed" && (
            <p className="text-muted-foreground text-sm">
              Changes show on the big screen straight away.
            </p>
          )}
        </fieldset>
      )}

      {/* The quieter steps (back, or off the screen), well clear of the main button */}
      {others.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3 lg:order-last lg:mt-4">
          {others.map((step, index) => (
            <Button
              key={step.label}
              ref={!main && index === 0 ? firstAction : undefined}
              variant="quiet"
              size="pill"
              className="h-auto min-h-12 py-2 whitespace-normal"
              disabled={step.disabled}
              aria-disabled={isBusy || undefined}
              onClick={() => take(step.stage)}
            >
              {step.label}
            </Button>
          ))}
        </div>
      )}

      {/* The main step: pinned to the bottom of a phone, so it's always in the same place under
          the thumb, and at the foot of the card on a laptop */}
      {main && (
        <div className="bg-background/95 border-secondary fixed inset-x-0 bottom-0 z-20 border-t-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:static lg:z-auto lg:mt-auto lg:border-0 lg:bg-transparent lg:p-0 lg:pt-8 lg:backdrop-blur-none">
          <Button
            ref={firstAction}
            size="pillLg"
            className="shadow-lift h-auto min-h-14 w-full py-3 whitespace-normal lg:w-auto"
            disabled={main.disabled}
            aria-disabled={(!liveElsewhere && isBusy) || undefined}
            onClick={main.onClick}
          >
            {main.label}
          </Button>
        </div>
      )}
    </section>
  );
}

/** A note that a step changes what the room is watching */
function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-warning/60 bg-warning/10 rounded-inner text-foreground mt-4 flex max-w-prose items-start gap-2.5 border-2 px-4 py-3 font-medium">
      <WarningCircleIcon
        weight="bold"
        aria-hidden
        className="text-warning mt-0.5 size-5 shrink-0"
      />
      <span>{children}</span>
    </p>
  );
}

/**
 * The results as the big screen shows them (winner only and hidden counts too), so the host
 * can read out the winner without turning round to the screen
 */
function Results({ category }: { category: Category }) {
  // What the audience sees, from the category's own options (and its sources'), so a change
  // shows before the server answers
  const shown = visibleScores(
    { ...revealOptions(category), revealed: true },
    category.nominations.map(n => n.score ?? 0),
  );
  const placed = category.nominations
    .map((nomination, i) => ({ ...nomination, ...shown[i]! }))
    .filter(n => n.place !== null)
    .sort((a, b) => a.place! - b.place!);
  const winners = placed.filter(n => n.place === 1);
  const rest = placed.filter(n => n.place !== 1);
  const unit = (score: number) => `${score} ${getScoreLabel(category, score)}`;
  // What each was nominated for, so the host can read out the winning moment
  const describe = (description: string | null | undefined) =>
    resultDescription(category, description ?? null);

  if (winners.length === 0) {
    return (
      <p className="bg-muted rounded-inner mt-6 px-6 py-5 text-lg font-semibold">
        Nobody voted, so there&apos;s no winner.
      </p>
    );
  }
  return (
    <div className="bg-muted rounded-inner mt-6 px-6 py-5">
      <ul className="space-y-1">
        {winners.map(winner => (
          <li
            key={winner.id}
            className="flex flex-wrap items-baseline gap-x-3 text-3xl leading-tight font-bold text-balance"
          >
            <span className="flex items-baseline gap-2.5">
              <CrownSimpleIcon
                weight="fill"
                aria-label={winners.length > 1 ? "Tied winner" : "Winner"}
                className="text-winner size-6 shrink-0 translate-y-0.5"
              />
              {winner.name}
            </span>
            {winner.score !== null && (
              <span className="text-muted-foreground text-lg font-semibold tabular-nums">
                {unit(winner.score)}
              </span>
            )}
            {describe(winner.description) && (
              <span className="text-foreground mt-1 mb-2 w-full text-xl leading-snug font-medium text-pretty">
                {describe(winner.description)}
              </span>
            )}
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <ol className="border-border mt-4 space-y-1.5 border-t-2 pt-4">
          {rest.map(nomination => (
            <li key={nomination.id} className="flex items-baseline gap-3">
              <span className="text-muted-foreground w-9 shrink-0 text-sm font-semibold tabular-nums">
                {getOrdinal(nomination.place!)}
              </span>
              <span className="min-w-0 flex-1 font-medium">
                {nomination.name}
                {describe(nomination.description) && (
                  <span className="text-muted-foreground block text-sm leading-snug font-normal">
                    {describe(nomination.description)}
                  </span>
                )}
              </span>
              {nomination.score !== null && (
                <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                  {unit(nomination.score)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * The first category still to be revealed, skipping aggregates that are waiting for the
 * categories they add up (unless nothing else is left)
 */
const nextToReveal = (categories: Category[]) => {
  const unrevealed = categories.filter(c => !c.revealed);
  return unrevealed.find(c => !isWaiting(c)) ?? unrevealed[0];
};

/**
 * How many have voted in the category, from the live count while it's being voted on or waiting
 * for its reveal (still fetched while closed: the last votes' count may come after the host
 * closes it, or a reset may come then), and from the show after that.
 */
function useLiveVoters(category: Category, isVoting: boolean) {
  const trpc = useTRPC();
  const { data } = useQuery(
    trpc.award.getLiveCount.queryOptions(
      { categoryId: category.id },
      { enabled: isVoting },
    ),
  );
  return (isVoting ? data?.count : null) ?? category.estimatedVoters ?? 0;
}

function RevealOption({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="bg-muted rounded-inner flex items-start gap-3 px-4 py-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={value => onChange(value === true)}
        aria-describedby={`${id}-description`}
        className="border-input mt-0.5 size-5 rounded-md border-2"
      />
      <div className="space-y-1 leading-none">
        <Label htmlFor={id} className="text-base">
          {label}
        </Label>
        <p id={`${id}-description`} className="text-muted-foreground text-sm">
          {description}
        </p>
      </div>
    </div>
  );
}

/** A card with the shape set, for the run view's start and end: no awards yet, or the show done */
function QuietPanel({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "bg-card rounded-panel flex flex-col items-center px-6 py-16 text-center",
        className,
      )}
    >
      <ShapeMarks className="mb-5" />
      <h2 className="text-3xl font-bold">{title}</h2>
      <p className="text-muted-foreground mt-2">{children}</p>
    </section>
  );
}
