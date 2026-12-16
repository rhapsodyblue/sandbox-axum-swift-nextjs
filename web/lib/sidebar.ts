/**
 * The sidebar from 768px up (the design system's AppShell): closed or open (Todoist's toggle) and its
 * width, dragged on its edge like Claude Code's sidebar. Ported from sandbox-rails-api-vuejs
 * (`web/src/lib/sidebar.ts`), which keeps them in localStorage; here they are cookies, like the theme,
 * so the server renders `<html class="sidebar-collapsed" style="--sidebar-width: …">` and nothing jumps
 * on load. The layout's classes read both (`sidebar-collapsed:` in `globals.css`). Below 768px the
 * sidebar is a top bar and neither applies.
 */

export const SIDEBAR_COOKIE = "sidebar";
export const SIDEBAR_WIDTH_COOKIE = "sidebar-width";
/** A year, like the theme; the state is not sensitive. */
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/** Pixels: the design system's 256px, between 200 and 400; the keyboard moves it by 16. */
export const SIDEBAR_WIDTH = {
  min: 200,
  max: 400,
  default: 256,
  step: 16,
} as const;

/** The element IDs the toggle buttons, the resizer, and the focus handling share. */
export const SIDEBAR_IDS = {
  sidebar: "sidebar",
  close: "sidebar-close",
  open: "sidebar-open",
} as const;

export type SidebarState = { collapsed: boolean; width: number };

/** A width within the limits, in whole pixels; the default for anything that is not a number. */
export function clampSidebarWidth(width: number): number {
  if (!Number.isFinite(width)) return SIDEBAR_WIDTH.default;
  return Math.round(
    Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width)),
  );
}

/** The state from the cookies' values: open and 256px unless a valid state was saved. */
export function parseSidebarState(
  collapsed: string | undefined,
  width: string | undefined,
): SidebarState {
  const saved = Number(width ?? Number.NaN);
  return {
    collapsed: collapsed === "collapsed",
    width:
      saved >= SIDEBAR_WIDTH.min && saved <= SIDEBAR_WIDTH.max
        ? Math.round(saved)
        : SIDEBAR_WIDTH.default,
  };
}

/** Saves the state for the next page load (the defaults delete their cookie). */
export function saveSidebarState({ collapsed, width }: SidebarState): void {
  document.cookie = collapsed
    ? `${SIDEBAR_COOKIE}=collapsed; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`
    : `${SIDEBAR_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.cookie =
    width === SIDEBAR_WIDTH.default
      ? `${SIDEBAR_WIDTH_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
      : `${SIDEBAR_WIDTH_COOKIE}=${width}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

/** Shows the state on `<html>` (the server renders the same from the cookies). */
export function applySidebarState({ collapsed, width }: SidebarState): void {
  const root = document.documentElement;
  root.classList.toggle("sidebar-collapsed", collapsed);
  root.style.setProperty("--sidebar-width", `${width}px`);
}

/** "⌘B" on Apple devices, "Ctrl+B" elsewhere: for the toggle buttons' tooltips. */
export function sidebarShortcutLabel(): string {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘B" : "Ctrl+B";
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** Ctrl+B (⌘B on a Mac) toggles the sidebar, like shadcn/ui's, except while typing or in a dialog. */
export function isSidebarShortcut(event: KeyboardEvent): boolean {
  if (event.key.toLowerCase() !== "b" || !(event.ctrlKey || event.metaKey))
    return false;
  if (event.altKey || event.shiftKey || event.repeat) return false;
  return !isTyping(event.target) && !document.querySelector("dialog[open]");
}
