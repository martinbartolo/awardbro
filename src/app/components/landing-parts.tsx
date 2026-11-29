"use client";

import { useEffect, useRef, useState } from "react";

import { CrownSimpleIcon } from "@phosphor-icons/react";
import { useInView } from "motion/react";

import { buttonVariants } from "~/components/ui/button";
import { useReducedMotionAfterHydration } from "~/lib/hooks/useReducedMotionAfterHydration";
import { STAGE_HINTS, stepsFor, VOTING_STAGES } from "~/lib/stages";
import { cn } from "~/lib/utils";

import { PlayAgain } from "./show-demo";
import { StageStepper } from "./stage-stepper";
import { PlacePill, Tick, tileClass } from "./vote-parts";

/** The stages the example award goes through, with the host's one button at each */
const RUN = VOTING_STAGES.map(stage => ({
  stage,
  // The run view's own label for the next step
  button: stepsFor({
    stage,
    isAggregate: false,
    voters: 23,
    next: "Best Holiday Photo",
    unrevealedSources: [],
  }).primary!.label,
}));
/** With reduced motion, the picture holds on the moment before the reveal */
const HELD = VOTING_STAGES.indexOf("closed");
/** How long each step shows */
const STEP_MS = 2200;

/**
 * The run view in miniature: one award, its stepper, the run view's hint and the one button that
 * takes the next step, pressing through an award once (and again on request). A picture of the
 * run view, not a control.
 */
export function RunDemo() {
  const ref = useRef<HTMLElement>(null);
  // Only while it's on screen
  const onScreen = useInView(ref);
  const reduceMotion = useReducedMotionAfterHydration();
  const [index, setIndex] = useState(0);
  const last = RUN.length - 1;
  useEffect(() => {
    if (reduceMotion || !onScreen || index === last) return;
    const timer = setTimeout(() => setIndex(i => i + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [reduceMotion, onScreen, index, last]);
  const { stage, button } = RUN[reduceMotion ? HELD : index]!;

  return (
    <figure
      ref={ref}
      className="bg-card shadow-lift rounded-panel p-6 sm:p-8"
      aria-label="The run view, one award at a time, with one button for the next step."
    >
      <div aria-hidden>
        <p className="text-3xl leading-tight font-bold">Moment of the Year</p>
        <p className="text-muted-foreground mt-1 font-medium">Award 3 of 6</p>
        <StageStepper stages={VOTING_STAGES} current={stage} className="mt-5" />
        <p className="text-muted-foreground mt-5 min-h-[3lh] text-lg leading-snug">
          {STAGE_HINTS[stage]}
        </p>
        {/* The run view's main button, as a picture: flat, so it doesn't look pressable */}
        <div
          className={cn(
            buttonVariants({ size: "pillLg" }),
            "pointer-events-none mt-4 cursor-default",
          )}
        >
          {button}
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <PlayAgain
          shown={!reduceMotion && index === last}
          onClick={() => setIndex(0)}
        />
      </div>
    </figure>
  );
}

/** A tile as the vote page draws it: its tile and tick */
function Tile({ name, picked = false }: { name: string; picked?: boolean }) {
  return (
    <div className={cn(tileClass(picked), "flex items-center gap-3 px-4 py-3")}>
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      <Tick checked={picked} />
    </div>
  );
}

/**
 * A made-up team photo for the picture example: people (round heads, shoulders) against a
 * tinted backdrop, in the shape set's colours
 */
function Snap({
  backdrop,
  people,
}: {
  backdrop: string;
  /** Each person's x, their top's colour, and whether they stand taller */
  people: { x: number; colour: string; skin: string; tall?: boolean }[];
}) {
  return (
    <svg viewBox="0 0 100 75" className="block size-full">
      <rect width="100" height="75" fill={backdrop} />
      {people.map(({ x, colour, skin, tall }) => {
        const top = tall ? 26 : 32;
        return (
          <g key={x}>
            <path
              d={`M${x - 15} 75 Q${x - 15} ${top + 16} ${x} ${top + 16} Q${x + 15} ${top + 16} ${x + 15} 75 Z`}
              fill={colour}
            />
            <circle cx={x} cy={top + 6} r="8.5" fill={skin} />
          </g>
        );
      })}
    </svg>
  );
}

/** The two team photos: the first is the pick */
const SNAPS = [
  {
    backdrop: "#7c8cff",
    people: [
      { x: 24, colour: "#2ec4a6", skin: "#8d5a3b" },
      { x: 50, colour: "#ff7a5c", skin: "#f3c9a8", tall: true },
      { x: 76, colour: "#16153a", skin: "#c68b5e" },
    ],
    picked: true,
  },
  {
    backdrop: "#ff8fc6",
    people: [
      { x: 34, colour: "#7c8cff", skin: "#e0ac85", tall: true },
      { x: 66, colour: "#2ec4a6", skin: "#5c3a26" },
    ],
    picked: false,
  },
];

/** The four kinds of category, each as an example award in the vote page's own parts */
export function CategoryKinds() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" aria-hidden>
      <Kind title="Funniest Person" how="Everyone picks one.">
        <div className="space-y-2">
          <Tile name="Sam" picked />
          <Tile name="Jordan" />
        </div>
      </Kind>
      <Kind title="Best Holiday Photo" how="Everyone picks a picture.">
        <div className="grid grid-cols-2 gap-2">
          {SNAPS.map(({ backdrop, people, picked }) => (
            // The vote page's picture tile: the photo on a tile, the tick on its corner
            <div
              key={backdrop}
              className={cn(
                "shadow-soft relative rounded-[18px] p-1.5",
                picked ? "bg-primary" : "bg-card",
              )}
            >
              <div className="overflow-hidden rounded-[13px]">
                <Snap backdrop={backdrop} people={people} />
              </div>
              <span
                className={cn(
                  "shadow-soft absolute top-3 right-3 rounded-full p-1",
                  picked ? "bg-primary" : "bg-card",
                )}
              >
                <Tick checked={picked} />
              </span>
            </div>
          ))}
        </div>
      </Kind>
      <Kind title="Best Cook" how="Everyone ranks their top 3.">
        <div className="space-y-2">
          {["Mia", "Alex", "Jordan"].map((name, place) => (
            <div
              key={name}
              className="bg-card shadow-soft flex items-center gap-3 rounded-[16px] px-3 py-2.5"
            >
              <PlacePill place={place + 1} />
              <span className="truncate font-semibold">{name}</span>
            </div>
          ))}
        </div>
      </Kind>
      <Kind
        title="Legend of the Year"
        how="Adds up the others. No voting, just the reveal."
      >
        <div className="flex h-[6.5rem] items-end justify-center gap-2">
          {[
            { height: "55%", colour: "var(--column-2)" },
            { height: "78%", colour: "var(--column-4)" },
            { height: "100%", colour: "var(--winner)", crown: true },
          ].map(({ height, colour, crown }) => (
            <div
              key={colour}
              className="relative w-12 rounded-t-[10px]"
              style={{ height, backgroundColor: colour }}
            >
              {crown && (
                <CrownSimpleIcon
                  weight="fill"
                  className="text-winner absolute -top-6 left-1/2 size-5 -translate-x-1/2"
                />
              )}
            </div>
          ))}
        </div>
      </Kind>
    </div>
  );
}

function Kind({
  title,
  how,
  children,
}: {
  title: string;
  how: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background rounded-panel flex flex-col p-5">
      <p className="text-xl font-bold">{title}</p>
      <p className="text-muted-foreground mb-4">{how}</p>
      <div className="mt-auto">{children}</div>
    </div>
  );
}
