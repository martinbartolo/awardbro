"use client";

import type * as React from "react";

import { Button, type ButtonProps } from "./button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

/**
 * A button with a tooltip, for the host views' icon buttons. Apart from Button, so pages without
 * one (a voter's phone) don't load the tooltip library.
 */
export function TooltipButton({
  tooltip,
  tooltipOptions,
  ...props
}: ButtonProps & {
  tooltip: React.ReactNode;
  tooltipOptions?: {
    side?: React.ComponentProps<typeof TooltipContent>["side"];
    align?: React.ComponentProps<typeof TooltipContent>["align"];
    sideOffset?: React.ComponentProps<typeof TooltipContent>["sideOffset"];
    style?: React.CSSProperties;
    className?: string;
    delayDuration?: number;
  };
}) {
  return (
    <TooltipProvider>
      <Tooltip delayDuration={tooltipOptions?.delayDuration}>
        <TooltipTrigger asChild>
          <Button {...props} />
        </TooltipTrigger>
        <TooltipContent
          side={tooltipOptions?.side}
          align={tooltipOptions?.align}
          sideOffset={tooltipOptions?.sideOffset}
          style={tooltipOptions?.style}
          className={tooltipOptions?.className}
        >
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
