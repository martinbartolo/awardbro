"use client";

import { useActiveTheme } from "~/lib/theme";
import { THEME_BACKGROUND } from "~/lib/theme-background";

/**
 * Colours the browser's bar to match the page's theme, whichever page set it (`setDocumentTheme`).
 * React owns the tag (it hoists it into the head), so it outlives page changes, which replace the
 * head's own tags. Dark until the page hydrates.
 */
export function ThemeColor() {
  return (
    <meta name="theme-color" content={THEME_BACKGROUND[useActiveTheme()]} />
  );
}
