"use client";

import { useEffect, useRef, useState } from "react";

import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  CrownSimpleIcon,
} from "@phosphor-icons/react";
import { useInView } from "motion/react";
import { QRCodeSVG } from "qrcode.react";

import { Button } from "~/components/ui/button";
import { launchConfetti, originAt, shapeColours } from "~/lib/confetti";
import { useReducedMotionAfterHydration } from "~/lib/hooks/useReducedMotionAfterHydration";
import { EXAMPLE_CODE } from "~/lib/join";
import {
  columnColours,
  CONFETTI_AFTER,
  NAMES_LAND_AFTER,
  podium,
  REVEAL_SETTLED,
  REVEAL_START,
  type RevealPhase,
  revealTimeline,
  riseOrder,
  waitingHeight,
} from "~/lib/podium";
import { cn } from "~/lib/utils";

/** The example show: one category, its nominations and the final count */
const CATEGORY = {
  id: "demo-moment-of-the-year",
  name: "Moment of the Year",
};
const NOMINATIONS = [
  { id: "karaoke", name: "The karaoke duet", score: 9, place: 1 },
  { id: "reply-all", name: "The reply-all incident", score: 7, place: 2 },
  { id: "surprise", name: "The surprise party", score: 4, place: 3 },
  { id: "fire-alarm", name: "The fire alarm", score: 3, place: 4 },
];
const PICK = NOMINATIONS[0]!;
/** The count climbs by this many while voting is open (the guest's vote among them) */
const LIVE_VOTES = 6;
const VOTERS = 23;
const FIRST_COUNT = VOTERS - LIVE_VOTES;

const RESULTS = podium(NOMINATIONS, { winnerOnly: false });
const COLOURS = columnColours(
  CATEGORY.id,
  NOMINATIONS.map(n => n.id),
  new Set(NOMINATIONS.map(n => n.id)),
);
/** Left to right, as the big screen stands them */
const COLUMNS = [...RESULTS.columns].sort((a, b) => a.slot - b.slot);
/** Who rises when: the named runners-up (shortest first), then the final race with the winner */
const RACE = riseOrder(RESULTS.columns);
const NAMED = RACE.named.map(c => c.id);
const FINALISTS = new Set(RACE.finalists.map(c => c.id));
const TALLEST_RUNNER_UP = Math.max(
  ...RESULTS.columns.filter(c => !c.winner).map(c => c.height),
);
/** The columns' share of the podium's height at full score */
const SCALE = 62;

/** The night before the reveal, by step, and when each starts (milliseconds) */
const VOTE = { picked: 1400, voteIn: 2600, closed: 5200, revealed: 6600 };
/** The reveal itself, timed as the big screen times it, from when the results show */
const REVEAL = revealTimeline(NAMED.length);
/** When the night is over and it offers to play again: the crown, and a moment on the winner */
const END = VOTE.revealed + REVEAL.at(-1)!.at + 2500;

type Night = {
  /** Whether the guest has picked, and whether their vote is in */
  picked: boolean;
  voteIn: boolean;
  closed: boolean;
  revealed: boolean;
  count: number;
  reveal: RevealPhase;
};
const START: Night = {
  picked: false,
  voteIn: false,
  closed: false,
  revealed: false,
  count: FIRST_COUNT,
  reveal: REVEAL_START,
};
const RESULT: Night = {
  picked: true,
  voteIn: true,
  closed: true,
  revealed: true,
  count: VOTERS,
  reveal: REVEAL_SETTLED,
};

/**
 * Where the example night has got to. It plays once, while it's on screen, and stops on the
 * winner (moving content that never stops fails WCAG 2.2.2); `replay` plays it again. With
 * reduced motion it holds the result.
 */
function useNight() {
  const ref = useRef<HTMLElement>(null);
  const onScreen = useInView(ref);
  const reduceMotion = useReducedMotionAfterHydration();
  const [night, setNight] = useState(START);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (reduceMotion || !onScreen || finished) return;
    // The current loop's timers: each loop starts a fresh list, so it never grows
    let timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, change: (night: Night) => Partial<Night>) =>
      timers.push(
        setTimeout(() => setNight(n => ({ ...n, ...change(n) })), ms),
      );
    const play = () => {
      timers = [];
      setNight(START);
      for (let vote = 1; vote <= LIVE_VOTES; vote++) {
        at(vote * 750, () => ({ count: FIRST_COUNT + vote }));
      }
      at(VOTE.picked, () => ({ picked: true }));
      at(VOTE.voteIn, () => ({ voteIn: true }));
      at(VOTE.closed, () => ({ closed: true }));
      at(VOTE.revealed, () => ({ revealed: true }));
      for (const { at: ms, change } of REVEAL) {
        at(VOTE.revealed + ms, n => ({ reveal: { ...n.reveal, ...change } }));
      }
      timers.push(setTimeout(() => setFinished(true), END));
    };
    play();
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion, onScreen, finished, round]);

  return {
    ref,
    night: reduceMotion ? RESULT : night,
    animate: !reduceMotion,
    finished: !reduceMotion && finished,
    replay: () => {
      setFinished(false);
      setRound(r => r + 1);
    },
  };
}

/**
 * Plays a demo again once it has stopped. Always there, so the page doesn't shift, but hidden
 * (and out of the tab order) while the demo plays.
 */
export function PlayAgain({
  shown,
  onClick,
  className,
}: {
  shown: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="quiet"
      size="sm"
      className={cn(
        "h-11 rounded-full px-4 transition-opacity duration-300",
        !shown && "invisible opacity-0",
        className,
      )}
      onClick={onClick}
    >
      <ArrowCounterClockwiseIcon weight="bold" />
      Play again
    </Button>
  );
}

/**
 * The homepage's proof: an example show playing on a big screen, with a guest's phone voting in
 * front of it (from a small tablet up). Drawn in the app's own parts and colours, and revealed on
 * the big screen's own timeline, so it looks and moves like the real thing. Drawn rather than the
 * real big screen, which is laid out for a TV and would be too small to read on a phone.
 */
export function ShowDemo({ className }: { className?: string }) {
  const { ref, night, animate, finished, replay } = useNight();
  const { reveal } = night;

  // The winner's confetti, inside the screen, as the real reveal does it
  const canvas = useRef<HTMLCanvasElement>(null);
  const winnerColumn = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!animate || !reveal.crowned || !canvas.current) return;
    const target = canvas.current;
    let stop: (() => void) | undefined;
    // As on the big screen: once the winner's name has landed
    const timer = setTimeout(() => {
      stop = launchConfetti(target, {
        colours: shapeColours(target),
        origin: originAt(target, winnerColumn.current),
      });
    }, CONFETTI_AFTER);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [animate, reveal.crowned]);

  return (
    <figure
      ref={ref}
      // From a small tablet up, the phone stands at the screen's lower left, over its frame but
      // clear of the podium
      className={cn("relative sm:pb-[8%] sm:pl-[21%]", className)}
      aria-label={`An example show. A guest votes for ${PICK.name} on their phone, and ${PICK.name} is crowned ${CATEGORY.name} on the big screen.`}
    >
      {/* The big screen */}
      <div aria-hidden className="bg-card shadow-lift rounded-[22px] p-[1.4%]">
        <div className="bg-background @container relative flex aspect-video flex-col overflow-hidden rounded-[16px] px-[5%] pt-[4%] [--u:0.56cqw]">
          <div className="text-muted-foreground flex items-baseline justify-between text-[max(10px,2.4cqw)] font-medium">
            <span>Award 3 of 6</span>
            {/* The room code moves up here once voting has closed */}
            <span
              className={cn(
                "transition-opacity duration-300",
                !night.closed && "opacity-0",
              )}
            >
              Room{" "}
              <b className="text-foreground tracking-wide">{EXAMPLE_CODE}</b>
            </span>
          </div>
          <p className="mt-[1.5cqw] text-center text-[5.6cqw] leading-none font-bold">
            {CATEGORY.name}
          </p>

          <div className="relative min-h-0 flex-1">
            {/* Voting: how to join and the live count, then "Voting has closed" */}
            {!night.revealed && (
              <div className="absolute inset-0 flex items-center justify-center gap-[8cqw]">
                {!night.closed && (
                  <div className="flex items-center gap-[2.5cqw]">
                    {/* White in both themes, as on the real screen */}
                    <div className="size-[15cqw] shrink-0 rounded-[1.6cqw] bg-white p-[1.2cqw]">
                      <QRCodeSVG
                        value="https://awardbro.com"
                        size={128}
                        marginSize={0}
                        fgColor="#16153a"
                        className="size-full"
                      />
                    </div>
                    <div className="text-muted-foreground text-[max(10px,2.2cqw)] leading-tight font-medium">
                      <p>Scan to vote, or enter</p>
                      <p className="text-foreground mt-[0.6cqw] text-[6cqw] leading-none font-bold tracking-[0.06em]">
                        {EXAMPLE_CODE}
                      </p>
                    </div>
                  </div>
                )}
                <div className="text-center">
                  <p className="text-[13cqw] leading-none font-bold tabular-nums">
                    {night.count}
                  </p>
                  <p className="text-muted-foreground text-[max(10px,2.6cqw)] font-medium">
                    {night.closed ? "Voting has closed" : "people have voted"}
                  </p>
                </div>
              </div>
            )}

            {/* The podium */}
            {night.revealed && (
              <div className="absolute inset-x-[4%] top-[6%] bottom-0 flex items-end justify-center gap-[2.4%]">
                {COLUMNS.map(column => {
                  // In the final race: rises with the winner, unnamed until the crown
                  const racing = column.winner || FINALISTS.has(column.id);
                  const crowned = column.winner && reveal.crowned;
                  const risen = racing
                    ? reveal.tense || reveal.crowned
                    : NAMED.indexOf(column.id) < reveal.risen;
                  const height = !risen
                    ? 0
                    : column.winner && !crowned
                      ? waitingHeight(column.height, TALLEST_RUNNER_UP)
                      : column.height;
                  const labelled = racing ? reveal.crowned : risen;
                  return (
                    <div
                      key={column.id}
                      className="flex h-full w-[21%] flex-col items-stretch justify-end"
                    >
                      <div
                        className={cn(
                          "text-center transition-opacity duration-300",
                          labelled ? "opacity-100" : "opacity-0",
                        )}
                        // The finalists' names land once the beat has faded, as on the big screen
                        style={
                          racing && labelled
                            ? { transitionDelay: `${NAMES_LAND_AFTER}ms` }
                            : undefined
                        }
                      >
                        {crowned && (
                          <CrownSimpleIcon
                            weight="fill"
                            className="text-winner mx-auto size-[5cqw]"
                          />
                        )}
                        {/* Two lines at most, so a name fits a phone-width screen too */}
                        <p className="line-clamp-2 text-[max(10px,2.6cqw)] leading-tight font-bold">
                          {column.name}
                        </p>
                        <p className="text-muted-foreground mb-[1cqw] text-[max(10px,2cqw)] tabular-nums">
                          {column.score} votes
                        </p>
                      </div>
                      <div
                        ref={column.winner ? winnerColumn : undefined}
                        className={cn(
                          "rounded-t-[2cqw] transition-[height,background-color] duration-700 ease-[var(--ease-out-soft)]",
                          crowned && "bg-winner",
                          racing &&
                            reveal.tense &&
                            !reveal.crowned &&
                            "motion-safe:animate-[podium-tense_0.18s_linear_infinite]",
                        )}
                        style={{
                          height: `${height * SCALE}%`,
                          backgroundColor: crowned
                            ? undefined
                            : `var(--column-${COLOURS.get(column.id)})`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* The beat before the crown, over the whole screen, as on the big screen */}
          <p
            className={cn(
              "bg-background absolute inset-0 grid place-items-center text-[7cqw] font-bold transition-opacity duration-300",
              reveal.beat ? "opacity-100" : "opacity-0",
            )}
          >
            And the winner is…
          </p>
          <canvas
            ref={canvas}
            className="pointer-events-none absolute inset-0 size-full"
          />
        </div>
      </div>

      {/* A guest's phone, from a small tablet up (too small to read on a phone) */}
      <div
        aria-hidden
        className="bg-card shadow-lift absolute bottom-0 left-0 hidden w-[25%] rounded-[28px] p-[1.2%] sm:block"
      >
        <div className="bg-background @container flex aspect-[9/17] flex-col overflow-hidden rounded-[23px] px-[7%] pt-[9%] pb-[7%]">
          <p className="text-muted-foreground text-[max(10px,6.4cqw)] font-medium">
            {night.closed ? "Voting has closed" : "Voting is open"}
          </p>
          <p className="mt-[2cqw] text-[9.5cqw] leading-tight font-bold">
            {CATEGORY.name}
          </p>

          {!night.voteIn ? (
            <>
              {/* The vote page's tiles and tick, drawn to the phone's scale */}
              <div className="mt-[5cqw] space-y-[3.5cqw]">
                {NOMINATIONS.slice(0, 3).map(nomination => {
                  const picked = nomination.id === PICK.id && night.picked;
                  return (
                    <div
                      key={nomination.id}
                      className={cn(
                        "flex items-center gap-[4cqw] rounded-[5cqw] px-[5cqw] py-[4.5cqw] transition-colors duration-200",
                        picked
                          ? "bg-primary text-primary-foreground"
                          : "bg-card",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-[7cqw] shrink-0 place-items-center rounded-full border-[0.8cqw]",
                          picked
                            ? "border-primary-foreground bg-primary-foreground"
                            : "border-muted-foreground/70",
                        )}
                      >
                        {picked && (
                          <span className="bg-primary size-[2.6cqw] rounded-full" />
                        )}
                      </span>
                      <span className="truncate text-[max(10px,6.8cqw)] font-semibold">
                        {nomination.name}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                className={cn(
                  "mt-auto rounded-full py-[4.5cqw] text-center text-[max(10px,6.8cqw)] font-bold transition-colors duration-200",
                  night.picked
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground",
                )}
              >
                {night.picked ? `Vote for ${PICK.name}` : "Pick one"}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <span className="bg-primary text-primary-foreground grid size-[24cqw] place-items-center rounded-full">
                <CheckIcon weight="bold" className="size-[12cqw]" />
              </span>
              <p className="mt-[6cqw] text-[9cqw] font-bold">Your vote is in</p>
              <p className="text-muted-foreground mt-[2cqw] text-[max(10px,6.4cqw)]">
                You voted for {PICK.name}.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <PlayAgain shown={finished} onClick={replay} />
      </div>
    </figure>
  );
}
