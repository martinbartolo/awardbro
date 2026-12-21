"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { CrownSimpleIcon } from "@phosphor-icons/react";

import { launchConfetti, originAt, shapeColours } from "~/lib/confetti";
import { resultDescription, showsPictures } from "~/lib/images";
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
import { getScoreLabel, type LabelledCategory } from "~/lib/scoring";
import { cn, listFormat } from "~/lib/utils";

import { FittedText } from "./fitted-text";
import { NominationDescription } from "./nomination-description";

type Nomination = {
  id: string;
  name: string;
  description: string | null;
  /** Null when the show hides it */
  score: number | null;
  /** 1 for the winners; null without votes, or when the show hides it */
  place: number | null;
};

export type RevealedCategory = LabelledCategory & {
  id: string;
  name: string;
  nominations: Nomination[];
  reveals: { winnerOnly: boolean };
};

/**
 * A revealed category's results as a podium: each nomination a rounded column in its own colour,
 * the winner in the middle. With `animate`, the results arrive as a race: the runners-up rise
 * from the shortest with their names, then the final race (the winner and second place rise
 * together, unnamed, and shake), the screen says "And the winner is…", then the winner's column
 * turns the winner colour and grows as both names land, and the confetti. Without it (a reload,
 * or reduced motion) the result shows at once.
 *
 * The list holds every result best first, whatever the order on screen, so screen readers (and
 * the end-to-end tests) read them in order.
 */
export function PodiumReveal({
  category,
  animate,
}: {
  category: RevealedCategory;
  /** Whether to play the reveal: only when it happens on this screen, with motion allowed */
  animate: boolean;
}) {
  const { winnerOnly } = category.reveals;
  const { columns, rest, winners } = useMemo(
    () => podium(category.nominations, { winnerOnly }),
    [category.nominations, winnerOnly],
  );
  const colours = useMemo(
    () =>
      columnColours(
        category.id,
        category.nominations.map(n => n.id),
        new Set(columns.map(c => c.id)),
      ),
    [category.id, category.nominations, columns],
  );
  const pictures = showsPictures(category);
  // What each was nominated for ("Phil" says little, and a category can nominate him twice)
  const describe = (description: string | null) =>
    resultDescription(category, description);
  const described = columns.some(column => describe(column.description));

  // Played once, from when the reveal first shows; later changes (the host switching what the
  // results show) move the columns without replaying it
  const [played] = useState(() => animate && winners.length > 0);
  const [phase, setPhase] = useState<RevealPhase>(
    played ? REVEAL_START : REVEAL_SETTLED,
  );
  const { named, finalists } = riseOrder(columns);
  // How many rise named in the sequence, as it starts
  const [namedCount] = useState(named.length);

  useEffect(() => {
    if (!played) return;
    const timers = revealTimeline(namedCount).map(({ at, change }) =>
      setTimeout(() => setPhase(p => ({ ...p, ...change })), at),
    );
    return () => timers.forEach(clearTimeout);
  }, [played, namedCount]);

  // Confetti from the winner's column, once the name has landed (so it isn't hidden as it does)
  const canvas = useRef<HTMLCanvasElement>(null);
  const winnerBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!played || !phase.crowned || !canvas.current) return;
    const target = canvas.current;
    return launchConfetti(target, {
      colours: shapeColours(canvas.current),
      // Measured as it bursts, once the column has grown
      origin: () => originAt(target, winnerBar.current),
      delay: CONFETTI_AFTER,
    });
  }, [played, phase.crowned]);

  const risenIds = new Set(named.slice(0, phase.risen).map(c => c.id));
  const finalistIds = new Set(finalists.map(c => c.id));
  const tallestRunnerUp = Math.max(
    0,
    ...columns.filter(c => !c.winner).map(c => c.height),
  );
  const singleWinner = winners.length === 1;
  // Nominations without a vote add nothing to "And the rest": one line says how many
  const restVoted = rest.filter(n => n.place !== null);
  const restWithout = rest.length - restVoted.length;

  if (winners.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-10 pb-12 text-center">
        <p className="text-stage-display leading-none font-bold">
          Nobody voted in this one.
        </p>
        <ol
          role="list"
          aria-label={`${category.name} results`}
          className="flex flex-wrap justify-center gap-4"
        >
          {category.nominations.map(nomination => (
            <li
              key={nomination.id}
              className="bg-card text-card-foreground text-stage-body rounded-full px-7 py-3 font-semibold"
            >
              {nomination.name}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  // Room above the columns for what stands on them: a single winner's name (in one line or two),
  // or the tie's headline
  const winnerName = singleWinner && winnerNameSize(winners[0]!.name, pictures);
  // The winner's name (or the tie's) is a headline across the top, over the podium rather than its
  // column: the runners-up's labels stand on their columns, under it, and never run into it
  // A single winner's description goes under its name, in the room kept for the headline
  const winnerDescription = winnerName && describe(winners[0]!.description);
  const headline = winnerName
    ? winnerName.lines * winnerName.u * NAME_LEADING +
      (winnerDescription ? WINNER_DESCRIPTION_U : 0)
    : TIE_HEADLINE_U;
  const reserve =
    headline + NAME_GAP + (pictures ? 0 : runnerUpLabelU(described) + NAME_GAP);
  // The names land with the crown, a moment after "And the winner is…" has faded
  const landing =
    played && phase.crowned
      ? { transitionDelay: `${NAMES_LAND_AFTER}ms` }
      : undefined;
  // The shortest column: a stub, its label above it clear of the bottom 5% of the screen, which
  // some TVs crop. With pictures, the photo and label are inside it (the name on one line).
  const floor = pictures ? 34 : 5;

  return (
    <>
      <div className="relative h-full">
        {/* The winner's name, the biggest thing on the screen, or the tie's winners named
            together, over the podium */}
        <div
          className={cn(
            "absolute inset-x-0 top-0 text-center",
            "ease-out-soft transition-[opacity,translate] duration-700 motion-reduce:transition-none",
            phase.crowned ? "opacity-100" : "translate-y-5 opacity-0",
          )}
          style={landing}
        >
          {/* In the lines the room above the columns was kept for */}
          <FittedText
            text={
              winnerName
                ? winners[0]!.name
                : `${listFormat.format(
                    columns
                      .filter(c => c.winner)
                      .sort((a, b) => a.slot - b.slot)
                      .map(c => c.name),
                  )} tie`
            }
            lines={winnerName ? winnerName.lines : 2}
            className={cn(
              "font-bold text-balance",
              winnerName
                ? cn("leading-[1.02]", winnerName.className)
                : "text-stage-title leading-[1.05]",
            )}
          />
          {winnerDescription && (
            <div className="text-muted-foreground mx-auto mt-[calc(var(--u)*1.2)] max-w-[calc(var(--u)*150)]">
              <FittedText
                text={winnerDescription}
                lines={WINNER_DESCRIPTION_LINES}
                className="text-stage-lead leading-[1.2] font-semibold text-balance"
              />
            </div>
          )}
        </div>
        <ol
          // Safari drops the list role of a list without bullets
          role="list"
          aria-label={`${category.name} results`}
          className="flex h-full justify-center gap-7"
          style={
            {
              "--reserve": `calc(var(--u) * ${reserve})`,
              "--floor": `calc(var(--u) * ${floor})`,
            } as React.CSSProperties
          }
        >
          {columns.map(column => {
            const { winner } = column;
            // In the final race: rises with the winner, unnamed, and lands its name with the crown
            const racing = winner || finalistIds.has(column.id);
            const crowned = winner && phase.crowned;
            const risen = racing
              ? phase.tense || phase.crowned
              : risenIds.has(column.id);
            // On under "And the winner is…" too, which covers it: stopping as the beat starts
            // would jump the columns back in front of the room
            const shaking = racing && phase.tense && !phase.crowned;
            const labelShown = racing ? phase.crowned : risen;
            // Before the crown the winner waits just under the leader
            const height =
              winner && !crowned
                ? waitingHeight(column.height, tallestRunnerUp)
                : column.height;
            const role = !winner
              ? "runnerUp"
              : singleWinner
                ? "winner"
                : "tied";
            const label =
              column.score !== null && getScoreLabel(category, column.score);
            const bar = risen ? barHeight(height) : "0px";
            // On top of the column, so a short column needn't hold it (pictures keep theirs inside)
            const labelOnTop = !winner && !pictures;
            const description = describe(column.description);

            // The host's photo at the top of the column. A winner's shows with the crown, with the
            // rest of its label, but loads from the start so it doesn't arrive late.
            const photo = pictures && (
              <div className={cn("mb-3", PHOTO_BOX[role].width)}>
                <NominationDescription
                  description={column.description}
                  isImage
                  // A picture that won't load leaves an icon in its place, the photo's size
                  thumbnail
                  // The whole photo, never cropped, standing on the label below it
                  imageClassName={cn(
                    "w-full items-end [&_img]:rounded-[calc(var(--u)*1.5)]",
                    PHOTO_BOX[role].shape,
                  )}
                />
              </div>
            );

            return (
              <li
                key={column.id}
                className={cn(
                  "relative flex min-w-0 basis-0 flex-col justify-end",
                  "ease-out-soft transition-[flex-grow,max-width] duration-700 motion-reduce:transition-none",
                  crowned
                    ? "max-w-[calc(var(--u)*56)]"
                    : "max-w-[calc(var(--u)*34)]",
                )}
                style={{
                  order: column.slot,
                  flexGrow: crowned ? (singleWinner ? 1.7 : 1.3) : 1,
                }}
              >
                {/* The winner's name is the headline over the podium; read here too, in order */}
                {role === "winner" && (
                  <span className="sr-only">Winner {column.name}</span>
                )}
                {role === "tied" && <span className="sr-only">Winner</span>}

                {/* A runner-up's name and count, standing on its column as it rises */}
                {labelOnTop && (
                  <div
                    className={cn(
                      "absolute inset-x-0 flex flex-col items-center gap-1 px-1 text-center",
                      "[transition:bottom_1200ms_var(--ease-out-soft),opacity_300ms_ease_300ms] motion-reduce:[transition:none]",
                      labelShown ? "opacity-100" : "opacity-0",
                    )}
                    style={{
                      bottom: `calc(${bar} + var(--u) * 1.5)`,
                    }}
                  >
                    <div className="w-full">
                      <FittedText
                        text={column.name}
                        // A line less when there's a description under it
                        lines={described ? 2 : 3}
                        // Hyphenated where a word is wider than the column, never cut anywhere
                        className="text-stage-body leading-tight font-semibold hyphens-auto"
                      />
                    </div>
                    {description && (
                      <div className="text-muted-foreground w-full">
                        <FittedText
                          text={description}
                          lines={DESCRIPTION_LINES}
                          className="text-stage-small leading-tight font-medium"
                        />
                      </div>
                    )}
                    {label && (
                      <span className="flex items-baseline gap-2 leading-none">
                        <span className="text-stage-score font-bold tabular-nums">
                          {column.score}
                        </span>
                        <span className="text-muted-foreground text-stage-small font-semibold">
                          {label}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                <div
                  ref={column.id === winners[0]?.id ? winnerBar : undefined}
                  className={cn(
                    "relative rounded-t-[calc(var(--u)*5)]",
                    // The crown turns the column's own colour into the winner's, quickly, while
                    // "And the winner is…" is still fading over it (a slower change, or a layer
                    // fading over it, shows muddy mixes of the two)
                    "[transition:height_1200ms_var(--ease-out-soft),background-color_250ms_ease-out] motion-reduce:[transition:none]",
                    crowned
                      ? "bg-winner"
                      : COLUMN_COLOURS[(colours.get(column.id) ?? 1) - 1],
                    crowned
                      ? "text-winner-foreground"
                      : "text-column-foreground",
                    shaking &&
                      "motion-safe:animate-[podium-tense_0.18s_linear_infinite]",
                  )}
                  style={{ height: bar }}
                >
                  {!labelOnTop && (
                    <div
                      className={cn(
                        "absolute inset-x-0 top-6 flex items-center gap-1 px-3 text-center",
                        // A runner-up's score above its name (its name comes first in the list)
                        winner ? "flex-col" : "flex-col-reverse",
                        "transition-opacity duration-300 motion-reduce:transition-none",
                        labelShown ? "opacity-100 delay-300" : "opacity-0",
                      )}
                      style={racing ? landing : undefined}
                    >
                      {/* On top: first for a winner, last (reversed) for a runner-up */}
                      {winner && photo}
                      {role !== "winner" && (
                        <div className="w-full">
                          <FittedText
                            text={column.name}
                            lines={pictures ? 1 : 3}
                            // Hyphenated where a word is wider than the column, never cut anywhere
                            className={cn(
                              "text-stage-body leading-tight font-semibold hyphens-auto",
                              role === "tied" && "font-bold",
                            )}
                          />
                        </div>
                      )}
                      {label && (
                        <span className={cn("leading-none", SCORE[role].line)}>
                          <span
                            className={cn(
                              "font-bold tabular-nums",
                              SCORE[role].size,
                            )}
                          >
                            {column.score}
                          </span>{" "}
                          <span className="text-stage-small font-semibold">
                            {label}
                          </span>
                        </span>
                      )}
                      {/* With the counts hidden, the winner's column holds the crown instead */}
                      {winner && !label && (
                        <CrownSimpleIcon
                          weight="fill"
                          aria-hidden
                          className="size-[calc(var(--u)*10)]"
                        />
                      )}
                      {/* A tied winner's under its score: the headline names them together */}
                      {role === "tied" && description && (
                        <div className="mt-2 w-full">
                          <FittedText
                            text={description}
                            lines={DESCRIPTION_LINES}
                            className="text-stage-small leading-tight font-semibold"
                          />
                        </div>
                      )}
                      {!winner && photo}
                    </div>
                  )}
                </div>
              </li>
            );
          })}

          {rest.length > 0 && (
            <li
              className={cn(
                "bg-track text-muted-foreground order-last flex max-w-[calc(var(--u)*40)] min-w-0 flex-1 basis-0 flex-col self-end rounded-t-[calc(var(--u)*5)] px-5 pt-5 pb-12",
                // Shown with the crown: listed from the start, they'd say who isn't in the race
                "transition-opacity duration-500 motion-reduce:transition-none",
                phase.crowned ? "opacity-100" : "opacity-0",
              )}
              style={landing}
            >
              <p className="text-stage-body text-foreground font-semibold">
                And the rest
              </p>
              <ul className="text-stage-body mt-2 space-y-1">
                {restVoted.map(nomination => (
                  <li key={nomination.id} className="flex gap-3">
                    <span className="min-w-0 flex-1">
                      <FittedText text={nomination.name} lines={1} />
                    </span>
                    {nomination.score !== null && (
                      <span className="ml-auto tabular-nums">
                        {nomination.score}
                      </span>
                    )}
                  </li>
                ))}
                {restWithout > 0 && (
                  <li>
                    {restVoted.length > 0 ? "+ " : ""}
                    {restWithout} without a vote
                  </li>
                )}
              </ul>
            </li>
          )}
        </ol>
      </div>

      {/* The spoken beat before the crown: gone before the winner's name lands */}
      <div
        aria-hidden
        className={cn(
          "bg-background text-stage-beat pointer-events-none fixed inset-0 z-40 grid place-items-center px-24 text-center font-bold",
          "transition-opacity duration-300",
          phase.beat ? "opacity-100" : "opacity-0",
        )}
      >
        And the winner is…
      </div>
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none fixed inset-0 z-50 size-full"
      />
    </>
  );
}

/** Each column's colour (`--column-1` to `--column-7`), written out so Tailwind finds them */
const COLUMN_COLOURS = [
  "bg-column-1",
  "bg-column-2",
  "bg-column-3",
  "bg-column-4",
  "bg-column-5",
  "bg-column-6",
  "bg-column-7",
];

type Role = "winner" | "tied" | "runnerUp";

/**
 * The box each column's photo fits in, whole: a single winner's the biggest, and as tall as a
 * portrait (its column has the room); the others square, so they fit the shortest column
 */
const PHOTO_BOX: Record<Role, { width: string; shape: string }> = {
  winner: { width: "w-[min(80%,calc(var(--u)*24))]", shape: "aspect-[3/4]" },
  tied: { width: "w-[min(70%,calc(var(--u)*16))]", shape: "aspect-square" },
  runnerUp: { width: "w-[min(78%,calc(var(--u)*13))]", shape: "aspect-square" },
};

/** The score and its unit: a single winner's large and stacked, the others on one line */
const SCORE: Record<Role, { line: string; size: string }> = {
  // Under the winner's name, and smaller: the name is the biggest thing on the screen
  winner: {
    line: "flex flex-col items-center gap-1",
    size: "text-stage-score",
  },
  tied: { line: "flex items-baseline gap-2", size: "text-stage-lead" },
  runnerUp: { line: "flex items-baseline gap-2", size: "text-stage-score" },
};

/** Line height of the winner's name, and its gap to the column under it (in --u) */
const NAME_LEADING = 1.02;
const NAME_GAP = 2;
/** A tie's headline, "A and B tie", at the title size in two lines at most */
const TIE_HEADLINE_U = 2 * 6.4 * 1.05;
/**
 * A runner-up's label on its column: a name in three lines at most, its count, and the gap. With
 * descriptions, the name takes two lines at most and its description (small) the lines under it.
 */
const runnerUpLabelU = (described: boolean) =>
  (described
    ? 2 * 3.6 * 1.25 + DESCRIPTION_LINES * 2.9 * 1.25
    : 3 * 3.6 * 1.25) +
  5.9 +
  3;
/** How many lines a runner-up's description (or a tied winner's) takes at most, small */
const DESCRIPTION_LINES = 3;
/** A single winner's description under its name: lead size, two lines at most, and the gap */
const WINNER_DESCRIPTION_LINES = 2;
const WINNER_DESCRIPTION_U = WINNER_DESCRIPTION_LINES * 4.2 * 1.2 + 1.2;

/**
 * A single winner's name as big as it can be across the stage, in one line or two (at most the
 * headline size with pictures, to leave the columns room). `u` matches the size's token in
 * globals.css and `perLine` is about how many letters fit a line: the room above the columns is
 * worked out from them.
 */
const WINNER_NAME_SIZES = [
  { maxLength: 24, className: "text-stage-display", u: 10.4, perLine: 24 },
  { maxLength: 60, className: "text-stage-headline", u: 8, perLine: 32 },
  { maxLength: Infinity, className: "text-stage-title", u: 6.4, perLine: 40 },
];
const winnerNameSize = (name: string, pictures: boolean) => {
  const size = WINNER_NAME_SIZES.slice(pictures ? 1 : 0).find(
    size => name.length <= size.maxLength,
  )!;
  return { ...size, lines: name.length <= size.perLine ? 1 : 2 };
};

/**
 * A column's height: its share of the room under what stands on the columns (`--reserve`), so
 * the heights compare as the scores do, but never shorter than `--floor`, the room for a label
 */
const barHeight = (share: number) =>
  `max(var(--floor), (100% - var(--reserve)) * ${share})`;
