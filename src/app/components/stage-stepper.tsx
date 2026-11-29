import { type Stage, STAGE_LABELS } from "~/lib/stages";
import { cn } from "~/lib/utils";

/**
 * Where a category is in the show: its stages in order, the current one in the action colour
 * (a tint, so the run view's main button stays the one solid action shape), the ones before it
 * done. The run view's stepper, and the homepage's picture of it.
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
    <ol
      aria-label="Stages"
      className={cn(
        "grid grid-cols-2 gap-2",
        stages.length > 2 && "sm:grid-cols-4",
        className,
      )}
    >
      {stages.map((step, index) => (
        <li
          key={step}
          aria-current={index === currentIndex ? "step" : undefined}
          className={cn(
            "rounded-inner px-3 py-2.5 text-center text-sm font-semibold transition-colors duration-300",
            index === currentIndex
              ? "bg-primary/15 text-primary ring-primary/50 ring-2 ring-inset"
              : index < currentIndex
                ? "bg-muted text-foreground"
                : "bg-muted/60 text-muted-foreground",
          )}
        >
          {STAGE_LABELS[step]}
        </li>
      ))}
    </ol>
  );
}
