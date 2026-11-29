"use client";

import * as React from "react";

import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";

import { cn } from "~/lib/utils";

import { Input } from "./input";

/**
 * A password field with a button to show what's typed, so a host on a phone can check it before
 * creating a show or signing in (there's no way to reset it)
 */
export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<"input">, "type">
>(({ className, ...props }, ref) => {
  const [shown, setShown] = React.useState(false);
  return (
    <div className="relative">
      <Input
        ref={ref}
        type={shown ? "text" : "password"}
        // After the caller's classes, so its padding never covers the eye button
        className={cn(className, "pr-14")}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShown(s => !s)}
        aria-label="Show password"
        aria-pressed={shown}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
      >
        {shown ? (
          <EyeSlashIcon className="size-5" />
        ) : (
          <EyeIcon className="size-5" />
        )}
      </button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";
