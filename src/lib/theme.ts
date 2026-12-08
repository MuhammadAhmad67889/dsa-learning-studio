/**
 * Theme choice: "light" or "dark". The reader's saved choice wins;
 * otherwise the operating system preference decides. The root layout
 * loads public/theme-init.js before first paint, which applies the
 * same rule so there is no flash of the wrong theme.
 */

export type ThemeName = "light" | "dark";

export const THEME_STORAGE_KEY = "dsa-theme";

export function resolveTheme(
  stored: string | null,
  systemPrefersDark: boolean
): ThemeName {
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return systemPrefersDark ? "dark" : "light";
}

export function nextTheme(current: ThemeName): ThemeName {
  return current === "dark" ? "light" : "dark";
}
