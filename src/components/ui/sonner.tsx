"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

import { useIsMobile } from "~/lib/hooks/useIsMobile";
import { useActiveTheme } from "~/lib/theme";

const Toaster = ({ ...props }: ToasterProps) => {
  const isMobile = useIsMobile();
  const theme = useActiveTheme();

  return (
    <Sonner
      position={isMobile ? "top-center" : "top-right"}
      offset={16}
      theme={theme}
      className="toaster group"
      // The app's font and the theme's card, not Sonner's system font and black or white
      style={
        {
          fontFamily: "inherit",
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--card-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          // The theme's own colours: a card with the message, its icon in the state's colour
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lift group-[.toaster]:rounded-inner group-[.toaster]:text-base",
          error: "[&_[data-icon]]:text-destructive",
          success: "[&_[data-icon]]:text-success",
          warning: "[&_[data-icon]]:text-warning",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      swipeDirections={isMobile ? ["right"] : []}
      {...props}
    />
  );
};

export { Toaster };
