"use client";

import { useEffect, useState } from "react";

import { CrownSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";

import { useDocumentTheme, useWakeLock } from "~/lib/hooks/useBigScreen";
import { useShowEvents } from "~/lib/hooks/useShowEvents";
import { votingHasClosed } from "~/lib/stages";
import { cn, listFormat } from "~/lib/utils";
import { type RouterOutputs, useTRPC } from "~/trpc/react";

import { AggregateInfo } from "./aggregate-info";
import { FullscreenButton } from "./fullscreen-button";
import { JoinPanel, RoomCodeChip } from "./join-info";
import { LiveVoting } from "./live-voting";
import { PodiumReveal } from "./podium-reveal";

type Session = RouterOutputs["award"]["getSession"];
type Category = Session["categories"][number];

type LivePresentationProps = {
  initialSession: Session;
  code: string;
};

/** What the big screen shows for the category on it (or none), or the end of the show */
type Scene =
  "waiting" | "voting" | "closed" | "aggregate" | "revealed" | "finale";

const sceneOf = (category: Category | undefined, isOver: boolean): Scene => {
  if (!category) return isOver ? "finale" : "waiting";
  if (category.reveals.revealed) return "revealed";
  if (category.type === "AGGREGATE") return "aggregate";
  return votingHasClosed(category) ? "closed" : "voting";
};

/** Up to this many awards, the progress shows a dot for each */
const MAX_DOTS = 12;

/**
 * The big screen: the category on it, how to join, the live count, and the reveal. It follows
 * the show live, and the host's theme for it (dark or light).
 */
export function LivePresentation({
  initialSession,
  code,
}: LivePresentationProps) {
  const trpc = useTRPC();
  useShowEvents(code, { liveCounts: true });
  const {
    data: session,
    error,
    isError,
  } = useQuery(
    trpc.award.getSession.queryOptions(
      { code, bigScreen: true },
      { initialData: initialSession, retry: 3 },
    ),
  );

  // A deleted show (NOT_FOUND) says so on the stage instead
  const gone = error?.data?.code === "NOT_FOUND";
  useEffect(() => {
    if (isError && !gone)
      toast.error("Lost touch with the show. Reconnecting…");
  }, [isError, gone]);

  const theme = session.screenTheme === "PAPER" ? "light" : "dark";
  useDocumentTheme(theme);
  useWakeLock();

  const category = session.categories[0];
  const scene = sceneOf(category, session.finale !== null);

  // Each category's reveal plays once on this screen, as it happens (an aggregate's too, which goes
  // straight to its reveal). On a reload, or when the host shows a finished category's results
  // again, they show at once. Hiding the results and revealing them again, without the category
  // leaving the screen, plays it again.
  const reduceMotion = useReducedMotion();
  const [revealsShown, setRevealsShown] = useState(
    () => new Set(scene === "revealed" && category ? [category.id] : []),
  );
  const [playing, setPlaying] = useState<string | null>(null);
  // Set once per render: a category revealed straight after another (an aggregate) plays too
  if (scene === "revealed" && category && !revealsShown.has(category.id)) {
    setRevealsShown(new Set(revealsShown).add(category.id));
    setPlaying(category.id);
  } else if (playing !== null && category?.id !== playing) {
    setPlaying(null);
  }
  const playReveal =
    scene === "revealed" && playing === category?.id && !reduceMotion;

  // Joining is the main thing while waiting and voting; otherwise it moves to a corner, and once
  // the show is over it goes
  const joinInCorner =
    scene !== "waiting" && scene !== "voting" && scene !== "finale";

  return (
    <>
      <main
        // On <html> too (useDocumentTheme), but only once the page runs: here, so the server's
        // render shows the right theme from the first paint
        data-theme={theme === "light" ? "light" : undefined}
        className="big-screen bg-background text-foreground relative flex h-dvh flex-col overflow-hidden px-24 pt-16"
      >
        <header className="shrink-0">
          <h1 className="text-stage-title max-w-[calc(var(--u)*150)] leading-[1.05] font-bold tracking-[-0.01em] text-balance">
            {category?.name ?? session.name}
          </h1>
          {category?.description && (
            <p className="text-muted-foreground text-stage-body mt-2 line-clamp-2 max-w-[calc(var(--u)*130)]">
              {category.description}
            </p>
          )}
          <div className="mt-5 flex min-h-[calc(var(--u)*6)] items-center gap-5">
            {category ? (
              <Progress
                progress={session.progress}
                countsTowards={category.aggregateOf.map(a => a.name)}
              />
            ) : (
              <p className="text-muted-foreground text-stage-lead font-medium">
                {scene === "finale"
                  ? "That's the show! Here are tonight's winners."
                  : "Waiting for the next award."}
              </p>
            )}
            {joinInCorner && (
              <div className="ml-auto">
                <RoomCodeChip code={code} />
              </div>
            )}
          </div>
        </header>

        {gone ? (
          <p className="text-muted-foreground text-stage-lead flex min-h-0 flex-1 items-center pb-16 font-medium">
            This show has been deleted.
          </p>
        ) : (
          <AnimatePresence mode="wait">
            <motion.section
              // A new scene for each category and stage: a quick fade, no movement
              key={`${category?.id}-${scene}`}
              aria-live="polite"
              className={cn(
                "min-h-0 flex-1",
                scene === "revealed" ? "pt-10" : "pb-16",
              )}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.35 }}
            >
              {scene === "waiting" && (
                <div className="flex h-full items-center">
                  <JoinPanel code={code} />
                </div>
              )}

              {scene === "voting" && category && (
                <div className="flex h-full items-center justify-between gap-12">
                  <JoinPanel code={code} />
                  <LiveVoting
                    categoryId={category.id}
                    initialVoteCount={category.estimatedVoters ?? 0}
                  />
                </div>
              )}

              {/* The count stays where it was while voting, on the right */}
              {scene === "closed" && category && (
                <div className="flex h-full items-center justify-between gap-16">
                  <div>
                    <p className="text-stage-display leading-none font-bold">
                      Voting has closed
                    </p>
                    <p className="text-muted-foreground text-stage-lead mt-5 font-medium">
                      {category.estimatedVoters === 0
                        ? "Nobody voted in this one."
                        : "The winner is next."}
                    </p>
                  </div>
                  <LiveVoting
                    categoryId={category.id}
                    initialVoteCount={category.estimatedVoters ?? 0}
                  />
                </div>
              )}

              {scene === "finale" && session.finale && (
                <Finale awards={session.finale} />
              )}

              {scene === "aggregate" && category && (
                <AggregateInfo sourceCategories={category.sourceCategories} />
              )}

              {scene === "revealed" &&
                category &&
                (category.nominations.length === 0 ? (
                  <p className="text-muted-foreground text-stage-lead flex h-full items-center font-medium">
                    No nominations in this one.
                  </p>
                ) : (
                  <PodiumReveal category={category} animate={playReveal} />
                ))}
            </motion.section>
          </AnimatePresence>
        )}
      </main>
      {/* Outside the stage, whose spacing scales with the screen: a control keeps its own size */}
      <FullscreenButton />
    </>
  );
}

/** Which award of the show is on the screen: a dot for each, and "Award 4 of 9" */
function Progress({
  progress,
  countsTowards,
}: {
  progress: Session["progress"];
  /** The aggregate categories this one adds up into */
  countsTowards: string[];
}) {
  return (
    <div className="text-muted-foreground text-stage-small flex min-w-0 items-center gap-5 font-medium">
      {progress && progress.of <= MAX_DOTS && (
        <ol aria-hidden className="flex shrink-0 items-center gap-2.5">
          {Array.from({ length: progress.of }, (_, i) => (
            <li
              key={i}
              className={cn(
                "h-3 rounded-full",
                i + 1 === progress.award
                  ? "bg-primary w-9"
                  : i + 1 < progress.award
                    ? "bg-muted-foreground w-3"
                    : "bg-border w-3",
              )}
            />
          ))}
        </ol>
      )}
      {progress && (
        <p className="shrink-0">
          Award {progress.award} of {progress.of}
        </p>
      )}
      {countsTowards.length > 0 && (
        <p className="truncate">
          <span aria-hidden className="mr-5">
            ·
          </span>
          Counts towards {listFormat.format(countsTowards)}
        </p>
      )}
    </div>
  );
}

/**
 * The end of the show: every award and its winners, as the room saw them, so the night ends on
 * the screen rather than going back to "Waiting for the next award"
 */
function Finale({ awards }: { awards: NonNullable<Session["finale"]> }) {
  // Larger for a short show, smaller for a long one, so every award fits on the screen
  const size =
    awards.length <= 4
      ? {
          columns: "grid-cols-2",
          award: "text-stage-body",
          winners: "text-stage-title",
          card: "px-[calc(var(--u)*4)] py-[calc(var(--u)*3)]",
        }
      : awards.length <= 9
        ? {
            columns: "grid-cols-3",
            award: "text-stage-small",
            winners: "text-stage-lead",
            card: "px-[calc(var(--u)*4)] py-[calc(var(--u)*3)]",
          }
        : {
            columns: "grid-cols-4",
            award: "text-stage-small",
            winners: "text-stage-body",
            card: "px-[calc(var(--u)*3)] py-[calc(var(--u)*2)]",
          };
  return (
    <ol
      role="list"
      aria-label="Tonight's winners"
      className={cn(
        "grid h-full content-center gap-[calc(var(--u)*2.5)]",
        size.columns,
      )}
    >
      {awards.map(award => (
        <li
          key={award.id}
          className={cn("bg-card rounded-[calc(var(--u)*3)]", size.card)}
        >
          <p
            className={cn(
              "text-muted-foreground truncate font-semibold",
              size.award,
            )}
          >
            {award.name}
          </p>
          {award.winners.length > 0 ? (
            <p
              className={cn(
                "mt-[calc(var(--u)*1)] flex items-start gap-[calc(var(--u)*1.5)] leading-tight font-bold",
                size.winners,
              )}
            >
              <CrownSimpleIcon
                weight="fill"
                aria-hidden
                className="text-winner mt-[0.1em] size-[1em] shrink-0"
              />
              <span className="line-clamp-2">
                {listFormat.format(award.winners)}
              </span>
            </p>
          ) : (
            <p
              className={cn(
                "text-muted-foreground mt-[calc(var(--u)*1)] font-medium",
                size.winners,
              )}
            >
              {award.hasNominations ? "Nobody voted" : "No nominations"}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
