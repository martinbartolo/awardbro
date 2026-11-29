"use client";

import { useEffect, useRef, useState } from "react";

import { CheckIcon, CrownSimpleIcon } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";

import { ShapeMarks } from "~/app/components/shape-marks";
import { columnColours, podium } from "~/lib/podium";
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

/**
 * The night in one loop, by step: voting (the count climbs), the guest picks The Worm, their vote
 * is in, voting closes, "And the winner is…", the runners-up rise, the winner is crowned. Each
 * step's start, in milliseconds; the loop starts again after the last.
 */
const STEPS = [0, 1400, 2600, 5200, 6400, 7800, 9400] as const;
const LOOP = 14000;
const FINAL = STEPS.length - 1;
/** The steps, in STEPS' order */
const Step = {
  Voting: 0,
  Picked: 1,
  VoteIn: 2,
  Closed: 3,
  Drumroll: 4,
  RunnersUp: 5,
  Crowned: 6,
} as const;

/**
 * Which step of the example night is showing. It plays only while it's on screen; with reduced
 * motion it holds the result.
 */
function useNight() {
  const ref = useRef<HTMLDivElement>(null);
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

  return reduceMotion
    ? { ref, step: FINAL, count: VOTERS }
    : { ref, step, count };
}

/**
 * The homepage's proof: an example show playing on a big screen, with a guest's phone voting in
 * front of it. Drawn in the app's own parts and colours, so it looks like the real thing.
 */
export function ShowDemo({ className }: { className?: string }) {
  const { ref, step, count } = useNight();
  const voting = step < Step.Closed;
  const revealed = step >= Step.RunnersUp;

  return (
    <figure
      ref={ref}
      // The phone stands at the screen's lower left, over its frame but clear of the podium
      className={cn("relative pb-[8%] pl-[21%]", className)}
      aria-label={`An example show. A guest votes for ${PICK.name} on their phone, and ${PICK.name} is crowned ${CATEGORY.name} on the big screen.`}
    >
      {/* The big screen */}
      <div aria-hidden className="bg-card shadow-lift rounded-[22px] p-[1.4%]">
        <div className="bg-background @container relative flex aspect-video flex-col overflow-hidden rounded-[16px] px-[5%] pt-[4%]">
          <div className="text-muted-foreground flex items-baseline justify-between text-[2.4cqw] font-medium">
            <span>Award 3 of 6</span>
            <span>
              Room <b className="text-foreground tracking-wide">K7QF</b>
            </span>
          </div>
          <p className="mt-[1.5cqw] text-center text-[5.6cqw] leading-none font-bold">
            {CATEGORY.name}
          </p>

          <div className="relative min-h-0 flex-1">
            {/* Voting: the live count, then "Voting has closed" */}
            <div
              className={cn(
                "absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-500",
                step >= Step.Drumroll && "opacity-0",
              )}
            >
              <p className="text-[15cqw] leading-none font-bold tabular-nums">
                {count}
              </p>
              <p className="text-muted-foreground text-[2.8cqw] font-medium">
                {voting ? "people have voted" : "Voting has closed"}
              </p>
            </div>

            {/* The beat before the reveal */}
            <p
              className={cn(
                "absolute inset-0 grid place-items-center text-[7cqw] font-bold transition-opacity duration-500",
                step === Step.Drumroll ? "opacity-100" : "opacity-0",
              )}
            >
              And the winner is…
            </p>

            {/* The podium */}
            <div
              className={cn(
                "absolute inset-x-[4%] top-[6%] bottom-0 flex items-end justify-center gap-[2.4%] transition-opacity duration-300",
                revealed ? "opacity-100" : "opacity-0",
              )}
            >
              {COLUMNS.map(column => {
                const shown = column.winner
                  ? step >= Step.Crowned
                  : step >= Step.RunnersUp;
                const crowned = column.winner && step >= Step.Crowned;
                return (
                  <div
                    key={column.id}
                    className="flex h-full w-[21%] flex-col items-stretch justify-end"
                  >
                    <div
                      className={cn(
                        "text-center transition-opacity duration-300",
                        shown ? "opacity-100" : "opacity-0",
                      )}
                    >
                      {crowned && (
                        <CrownSimpleIcon
                          weight="fill"
                          className="text-winner mx-auto size-[5cqw]"
                        />
                      )}
                      <p className="truncate text-[2.6cqw] leading-tight font-bold">
                        {column.name}
                      </p>
                      <p className="text-muted-foreground mb-[1cqw] text-[2cqw] tabular-nums">
                        {column.score} votes
                      </p>
                    </div>
                    <div
                      className={cn(
                        "rounded-t-[2cqw] transition-[height,background-color] duration-700 ease-[var(--ease-out-soft)]",
                        crowned && "bg-winner",
                      )}
                      style={{
                        height: shown ? `${column.height * 62}%` : "0%",
                        backgroundColor: crowned
                          ? undefined
                          : `var(--column-${COLOURS.get(column.id)})`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* A guest's phone */}
      <div
        aria-hidden
        className="bg-card shadow-lift absolute bottom-0 left-0 w-[25%] rounded-[28px] p-[1.2%]"
      >
        <div className="bg-background @container flex aspect-[9/17] flex-col overflow-hidden rounded-[23px] px-[7%] pt-[9%] pb-[7%]">
          <p className="text-muted-foreground text-[5.6cqw] font-medium">
            K7QF · {voting ? "Voting is open" : "Voting has closed"}
          </p>
          <p className="mt-[2cqw] text-[9cqw] leading-tight font-bold">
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
                      <span className="truncate text-[6.4cqw] font-semibold">
                        {nomination.name}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                className={cn(
                  "mt-auto rounded-full py-[4.5cqw] text-center text-[6.4cqw] font-bold transition-colors duration-200",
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
              <p className="mt-[6cqw] text-[8.5cqw] font-bold">
                Your vote is in
              </p>
              <p className="text-muted-foreground mt-[2cqw] text-[5.6cqw]">
                You voted for {PICK.name}.
              </p>
              {!voting && <ShapeMarks className="mt-[8cqw] scale-75" />}
            </div>
          )}
        </div>
      </div>

      <figcaption className="text-muted-foreground absolute right-0 bottom-0 text-sm">
        An example show
      </figcaption>
    </figure>
  );
}
