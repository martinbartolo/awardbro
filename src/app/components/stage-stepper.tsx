import { CheckIcon } from "@phosphor-icons/react/dist/ssr";

import { type Stage, STAGE_LABELS } from "~/lib/stages";
import { cn } from "~/lib/utils";

/**
 * Where a category is in the show: its stages in order along a track, so it reads as progress
 * rather than as buttons. Done stages get a tick, the current one a solid dot in the action
 * colour (the label stays in the text colour, for contrast) and the ones to come an empty ring.
 * The run view's stepper, and the homepage's picture of it.
 */
export function StageStepper({
  stages,
  current,
  className,
}: {
  stages: Stage[];
  current: Stage;
  className?: string;
}) {
  const currentIndex = stages.indexOf(current);
  return (
    <ol aria-label="Stages" className={cn("flex items-start", className)}>
      {stages.map((step, index) => {
        const done = index < currentIndex;
        const isCurrent = index === currentIndex;
        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center gap-2 text-center"
          >
            {/* The track from the previous stage's dot to this one's, with a gap at each end */}
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-3 right-[calc(50%+1rem)] left-[calc(-50%+1rem)] h-0.5 -translate-y-1/2 rounded-full transition-colors duration-300",
                  index <= currentIndex ? "bg-primary" : "bg-input",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative grid size-6 place-items-center rounded-full border-2 transition-colors duration-300",
                done && "border-primary bg-primary text-primary-foreground",
                isCurrent && "border-primary",
                !done && !isCurrent && "border-input",
              )}
            >
              {done && <CheckIcon weight="bold" className="size-3.5" />}
              {isCurrent && (
                <span className="bg-primary size-2.5 rounded-full" />
              )}
            </span>
            <span
              className={cn(
                "px-1 text-xs leading-tight sm:text-sm",
                isCurrent
                  ? "text-foreground font-bold"
                  : done
                    ? "text-foreground font-medium"
                    : "text-muted-foreground font-medium",
              )}
            >
              {STAGE_LABELS[step]}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
