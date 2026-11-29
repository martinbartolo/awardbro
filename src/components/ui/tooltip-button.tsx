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
  ...props
}: ButtonProps & {
  tooltip: React.ReactNode;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button {...props} />
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
