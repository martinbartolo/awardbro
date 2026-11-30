import * as React from "react";

import { autofillDefaults } from "~/components/ui/autofill";
import { cn } from "~/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "border-input file:text-foreground placeholder:text-muted-foreground focus-visible:ring-ring focus-visible:border-ring flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...autofillDefaults({ type, autoComplete: props.autoComplete })}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

/**
 * The big round field (create a show, a show's password, a room code): 16px text on a phone, which
 * keeps iOS from zooming in, and 18px from a tablet up (over the base field's 14px). Its
 * placeholder is 14px on a phone (with a little less room on the left on the narrowest), so an
 * example like "Room code, e.g. K7LQ" isn't cut off. The right padding is the same at every width,
 * so a password field's room for its eye button (pr-14) isn't undone.
 */
const pillInput =
  "h-12 rounded-full px-4 max-sm:placeholder:text-sm max-[359px]:pl-3.5 md:text-lg";

export { Input, pillInput };
