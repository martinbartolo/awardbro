import { type Theme } from "~/lib/theme";

/**
 * Each theme's background (globals.css), which the browser's bar takes too (`theme-color`). Apart
 * from theme.ts, which is client-only, so the manifest can read it on the server.
 */
export const THEME_BACKGROUND: Record<Theme, string> = {
  dark: "#16153a",
  light: "#fff8ee",
};
