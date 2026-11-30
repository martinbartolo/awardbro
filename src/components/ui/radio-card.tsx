import { useId } from "react";

import { type Icon } from "@phosphor-icons/react";

import { cn } from "~/lib/utils";

/**
 * One option of a radio group as a card: a radio button named by its title and described by its
 * description, with the whole card to click. Its icon is drawn bold and hidden from screen readers
 * here, since server-built icons (category-type.tsx) don't read IconProvider.
 */
export function RadioCard({
  name,
  title,
  description,
  checked,
  onChange,
  icon: CardIcon,
  disabled = false,
  describedBy,
}: {
  name: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  icon?: Icon;
  disabled?: boolean;
  /** Another element that describes this option too, such as what the picked one adds */
  describedBy?: string;
}) {
  const id = useId();
  return (
    <label
      className={cn(
        "border-input flex gap-3 rounded-lg border p-3 transition-colors",
        "has-checked:border-primary has-checked:bg-primary/10",
        "has-focus-visible:ring-ring has-focus-visible:ring-2",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "hover:bg-accent/50 cursor-pointer",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-labelledby={`${id}-title`}
        aria-describedby={[`${id}-description`, describedBy]
          .filter(Boolean)
          .join(" ")}
        className="sr-only"
      />
      {CardIcon && (
        <CardIcon
          weight="bold"
          aria-hidden
          className="text-muted-foreground mt-0.5 size-4 shrink-0"
        />
      )}
      <span>
        <span id={`${id}-title`} className="block text-sm font-medium">
          {title}
        </span>
        <span
          id={`${id}-description`}
          className="text-muted-foreground block text-xs"
        >
          {description}
        </span>
      </span>
    </label>
  );
}
