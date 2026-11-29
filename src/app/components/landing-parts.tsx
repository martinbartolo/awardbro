"use client";

import { useEffect, useState } from "react";

import { CrownSimpleIcon } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";

import { type Stage, STAGE_HINTS, STAGE_LABELS } from "~/lib/stages";
import { cn, getOrdinal } from "~/lib/utils";

import { Tick } from "./vote-parts";

/** The host's one button through an award, with the stage the award is in before each press */
const RUN: { stage: Stage; button: string }[] = [
  { stage: "ready", button: "Open voting" },
  { stage: "open", button: "Close voting" },
  { stage: "closed", button: "Reveal the winner" },
  { stage: "revealed", button: "Next: Best Team Photo" },
];
const STEPPER: Stage[] = ["ready", "open", "closed", "revealed"];
/** How long each step shows */
const STEP_MS = 2200;

/**
 * The run view in miniature: one award, the stage it's in, and the one button that takes the next
 * step, pressing through an award on a loop (held on the reveal with reduced motion). A picture of
 * the run view, not a control.
 */
export function RunDemo() {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(
      () => setIndex(i => (i + 1) % RUN.length),
      STEP_MS,
    );
    return () => clearInterval(timer);
  }, [reduceMotion]);
  const { stage, button } = RUN[reduceMotion ? 2 : index]!;

  return (
    <figure
      className="bg-card shadow-lift rounded-panel p-6 sm:p-8"
      aria-label="The run view: one award at a time, with one button for the next step."
    >
      <div aria-hidden>
        <p className="text-3xl leading-tight font-bold">Best Dance Move</p>
        <p className="text-muted-foreground mt-1 font-medium">Award 3 of 6</p>
        <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPPER.map(step => (
            <li
              key={step}
              className={cn(
                "rounded-inner px-2 py-2.5 text-center text-sm font-semibold transition-colors duration-300",
                step === stage
                  ? "bg-primary/15 text-primary ring-primary/50 ring-2 ring-inset"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {STAGE_LABELS[step]}
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground mt-5 min-h-[3lh] text-lg leading-snug">
          {STAGE_HINTS[stage]}
        </p>
        {/* The real run view's main button, as a picture */}
        <div className="bg-primary text-primary-foreground shadow-lift mt-4 inline-flex h-14 items-center rounded-full px-8 text-lg font-bold">
          {button}
        </div>
      </div>
    </figure>
  );
}

/** A tile as the vote page draws it, with its tick */
function Tile({ name, picked }: { name: string; picked?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[16px] px-4 py-3",
        picked ? "bg-primary text-primary-foreground" : "bg-card",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full border-2",
          picked
            ? "border-primary-foreground bg-primary-foreground"
            : "border-muted-foreground/70",
        )}
      >
        {picked && <span className="bg-primary size-2 rounded-full" />}
      </span>
      <span className="truncate font-semibold">{name}</span>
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
      <Kind title="Best Dance Move" how="Everyone picks one.">
        <div className="space-y-2">
          <Tile name="The Worm" picked />
          <Tile name="Priya's Robot" />
        </div>
      </Kind>
      <Kind title="Best Team Photo" how="Everyone picks a picture.">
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
      <Kind title="Best Office Snack" how="Everyone ranks their top 3.">
        <div className="space-y-2">
          {["Crisps", "Hummus", "Haribo"].map((name, place) => (
            <div
              key={name}
              className="bg-card shadow-soft flex items-center gap-3 rounded-[16px] px-3 py-2.5"
            >
              <span className="bg-primary text-primary-foreground grid h-8 w-12 shrink-0 place-items-center rounded-full text-sm font-bold">
                {getOrdinal(place + 1)}
              </span>
              <span className="truncate font-semibold">{name}</span>
            </div>
          ))}
        </div>
      </Kind>
      <Kind
        title="Champion of Champions"
        how="Adds up the others: no voting, just the reveal."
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
