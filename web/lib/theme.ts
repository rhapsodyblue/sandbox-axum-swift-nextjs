/**
 * The color theme the user picked in the sidebar: System (the OS setting, the default), Light, or
 * Dark. Saved in the `theme` cookie (per browser; the API keeps no preference), so the server renders
 * `<html class="dark">` for Dark without a flash. System needs the browser's `prefers-color-scheme`,
 * which `THEME_SCRIPT` applies before the first paint. Same choices as sandbox-rails-api-vuejs, which
 * keeps them in localStorage instead.
 */

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "theme";
/** A year; the choice is not sensitive. */
export const THEME_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export function parseTheme(value: string | null | undefined): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : "system";
}

/**
 * Runs in `<head>` before the first paint: with System, follows the OS setting. Light and Dark are
 * already right in the server's markup. Keep in step with `parseTheme` and the theme switcher.
 */
export const THEME_SCRIPT = `try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/),c=m&&m[1];if(c!=="light"&&c!=="dark"){document.documentElement.classList.toggle("dark",matchMedia("${DARK_QUERY}").matches)}}catch(e){}`;
