"use client";

import { useEffect, useRef, useState } from "react";

import { CheckIcon, CrownSimpleIcon } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";

import { launchConfetti, shapeColours } from "~/lib/confetti";
import { EXAMPLE_CODE } from "~/lib/join";
import { columnColours, podium, riseOrder } from "~/lib/podium";
import { cn } from "~/lib/utils";

/** The example show: one category, its nominations and the final count */
const CATEGORY = { id: "demo-best-dance-move", name: "Best Dance Move" };
const NOMINATIONS = [
  { id: "worm", name: "The Worm", score: 9, place: 1 },
  { id: "robot", name: "Priya's Robot", score: 7, place: 2 },
  { id: "shuffle", name: "Dad Shuffle", score: 4, place: 3 },
  { id: "moonwalk", name: "Moonwalk", score: 3, place: 4 },
];
const VOTERS = 23;
const PICK = NOMINATIONS[0]!;

const RESULTS = podium(NOMINATIONS, { winnerOnly: false });
const COLOURS = columnColours(
  CATEGORY.id,
  NOMINATIONS.map(n => n.id),
  new Set(NOMINATIONS.map(n => n.id)),
);
/** Left to right, as the big screen stands them */
const COLUMNS = [...RESULTS.columns].sort((a, b) => a.slot - b.slot);
/** The runners-up rise from the shortest, one after another */
const RISE = riseOrder(RESULTS.columns)
  .filter(c => !c.winner)
  .map(c => c.id);
/** Where the leader stalls: just under the tallest runner-up */
const TENSE_HEIGHT =
  0.97 * Math.max(...RESULTS.columns.filter(c => !c.winner).map(c => c.height));
/** The columns' share of the podium's height at full score */
const SCALE = 62;

/**
 * The night in one loop, by step, as the real show runs it: voting (the count climbs), the guest
 * picks The Worm, their vote is in, voting closes, "And the winner is…", the runners-up rise, the
 * leader stalls and shakes, the winner is crowned. Each step's start, in milliseconds; the loop
 * starts again after the last.
 */
const Step = {
  Voting: 0,
  Picked: 1,
  VoteIn: 2,
  Closed: 3,
  Drumroll: 4,
  RunnersUp: 5,
  Tense: 6,
  Crowned: 7,
} as const;
const STEPS = [0, 1400, 2600, 5200, 6600, 8400, 10200, 11800];
const LOOP = 17000;
/** Between each runner-up's rise */
const RISE_GAP = 450;

/**
 * Which step of the example night is showing. It plays only while it's on screen; with reduced
 * motion it holds the result.
 */
function useNight() {
  const ref = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const [onScreen, setOnScreen] = useState(false);
  const [step, setStep] = useState<number>(Step.Voting);
  const [count, setCount] = useState(VOTERS - 6);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry?.isIntersecting ?? false),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduceMotion || !onScreen) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const play = () => {
      setCount(VOTERS - 6);
      STEPS.forEach((at, index) =>
        timers.push(setTimeout(() => setStep(index), at)),
      );
      // The count climbs while voting is open, the guest's vote among them
      for (let vote = 1; vote <= 6; vote++) {
        timers.push(setTimeout(() => setCount(VOTERS - 6 + vote), vote * 750));
      }
      timers.push(setTimeout(play, LOOP));
    };
    play();
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion, onScreen]);

  return {
    ref,
    step: reduceMotion ? Step.Crowned : step,
    count: reduceMotion ? VOTERS : count,
    animate: !reduceMotion,
  };
}

/** A column's height, as a share of the podium, at this step */
function columnHeight(column: (typeof COLUMNS)[number], step: number) {
  if (column.winner) {
    if (step >= Step.Crowned) return column.height * SCALE;
    return step >= Step.Tense ? TENSE_HEIGHT * SCALE : 0;
  }
  return step >= Step.RunnersUp ? column.height * SCALE : 0;
}

/**
 * The homepage's proof: an example show playing on a big screen, with a guest's phone voting in
 * front of it (from a small tablet up). Drawn in the app's own parts and colours, so it looks and
 * moves like the real thing.
 */
export function ShowDemo({ className }: { className?: string }) {
  const { ref, step, count, animate } = useNight();
  const voting = step < Step.Closed;
  const revealed = step >= Step.RunnersUp;
  const crowned = step >= Step.Crowned;

  // The winner's confetti, inside the screen, as the real reveal does it
  const canvas = useRef<HTMLCanvasElement>(null);
  const winnerColumn = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!animate || !crowned || !canvas.current) return;
    const frame = canvas.current.getBoundingClientRect();
    const bar = winnerColumn.current?.getBoundingClientRect();
    return launchConfetti(canvas.current, {
      colours: shapeColours(canvas.current),
      origin: bar
        ? {
            x: (bar.left + bar.width / 2 - frame.left) / frame.width,
            y: (bar.top - frame.top) / frame.height,
          }
        : { x: 0.5, y: 0.5 },
    });
  }, [animate, crowned]);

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
                voting && "opacity-0",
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
            <div
              className={cn(
                "absolute inset-0 flex items-center justify-center gap-[8cqw] transition-opacity duration-200",
                step >= Step.Drumroll && "opacity-0",
              )}
            >
              {voting && (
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
                  {count}
                </p>
                <p className="text-muted-foreground text-[max(10px,2.6cqw)] font-medium">
                  {voting ? "people have voted" : "Voting has closed"}
                </p>
              </div>
            </div>

            {/* The beat before the reveal, once the count has gone */}
            <p
              className={cn(
                "absolute inset-0 grid place-items-center text-[7cqw] font-bold transition-opacity",
                step === Step.Drumroll
                  ? "opacity-100 delay-200 duration-500"
                  : "opacity-0 duration-200",
              )}
            >
              And the winner is…
            </p>

            {/* The podium */}
            <div
              className={cn(
                "absolute inset-x-[4%] top-[6%] bottom-0 flex items-end justify-center gap-[2.4%]",
                !revealed && "invisible",
              )}
            >
              {COLUMNS.map(column => {
                const height = columnHeight(column, step);
                const isCrowned = column.winner && crowned;
                const tense = column.winner && step === Step.Tense;
                const rise = column.winner ? 0 : RISE.indexOf(column.id);
                const labelled = height > 0 && (!column.winner || isCrowned);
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
                      style={{
                        transitionDelay:
                          animate && labelled
                            ? `${rise * RISE_GAP + 400}ms`
                            : undefined,
                      }}
                    >
                      {isCrowned && (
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
                        isCrowned && "bg-winner",
                        tense &&
                          "motion-safe:animate-[podium-tense_0.18s_linear_infinite]",
                      )}
                      style={{
                        height: `${height}%`,
                        transitionDelay:
                          animate && step === Step.RunnersUp
                            ? `${rise * RISE_GAP}ms`
                            : undefined,
                        backgroundColor: isCrowned
                          ? undefined
                          : `var(--column-${COLOURS.get(column.id)})`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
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
            {voting ? "Voting is open" : "Voting has closed"}
          </p>
          <p className="mt-[2cqw] text-[9.5cqw] leading-tight font-bold">
            {CATEGORY.name}
          </p>

          {step < Step.VoteIn ? (
            <>
              <div className="mt-[5cqw] space-y-[3.5cqw]">
                {NOMINATIONS.slice(0, 3).map(nomination => {
                  const picked =
                    nomination.id === PICK.id && step >= Step.Picked;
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
                      {/* The vote page's tick: a ring, filled when picked */}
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
                  step >= Step.Picked
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground",
                )}
              >
                {step >= Step.Picked ? `Vote for ${PICK.name}` : "Pick one"}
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

      <figcaption className="text-muted-foreground mt-3 text-right text-sm sm:absolute sm:right-0 sm:bottom-0 sm:mt-0">
        An example show
      </figcaption>
    </figure>
  );
}
