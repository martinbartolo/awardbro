// No "use client": the ideas pages render the badge on the server, so the icons come from
// Phosphor's server build, with their weight given here rather than from IconProvider
import { type Icon } from "@phosphor-icons/react";
import {
  CheckSquareOffsetIcon,
  ImageIcon,
  ListNumbersIcon,
  StackIcon,
} from "@phosphor-icons/react/dist/ssr";

import { Badge } from "~/components/ui/badge";
import { type CategoryType } from "~/generated/prisma/enums";
import { cn } from "~/lib/utils";

/** The category types, in the order they're offered, each with what it means for voters */
export const CATEGORY_TYPES: Record<
  CategoryType,
  {
    label: string;
    description: string;
    icon: Icon;
    /** Its icon's colour in its badge (a mark colour); a normal category has no badge */
    iconClassName?: string;
  }
> = {
  NORMAL: {
    label: "Normal",
    description: "Voters pick one nomination.",
    icon: CheckSquareOffsetIcon,
  },
  IMAGE: {
    label: "Image",
    description: "Voters pick one picture. Each nomination is a picture link.",
    icon: ImageIcon,
    iconClassName: "text-mark-2",
  },
  RANKING: {
    label: "Ranking",
    description:
      "Voters rank their favourites. Higher places score more points.",
    icon: ListNumbersIcon,
    iconClassName: "text-mark-3",
  },
  AGGREGATE: {
    label: "Aggregate",
    description:
      "Adds up the results of other categories. No voting of its own.",
    icon: StackIcon,
    iconClassName: "text-mark-1",
  },
};

/** A category's type next to its name (manage page, run view, ideas pages); a normal category has none */
export function CategoryTypeBadge({
  type,
  rankingTop,
}: {
  type: CategoryType;
  rankingTop: number | null;
}) {
  const { label, icon: Icon, iconClassName } = CATEGORY_TYPES[type];
  if (!iconClassName) return null;
  return (
    // The type in the foreground colour, its icon in a mark colour (readable in both themes)
    <Badge
      variant="secondary"
      className="bg-muted text-foreground gap-1.5 rounded-full px-2.5 py-1 whitespace-nowrap"
    >
      <Icon
        weight="duotone"
        aria-hidden
        className={cn("size-3.5", iconClassName)}
      />
      {label}
      {type === "RANKING" && ` (Top ${rankingTop})`}
    </Badge>
  );
}
