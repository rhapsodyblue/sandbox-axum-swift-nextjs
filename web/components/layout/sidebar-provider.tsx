"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  applySidebarState,
  clampSidebarWidth,
  isSidebarShortcut,
  saveSidebarState,
  SIDEBAR_IDS,
  type SidebarState,
} from "@/lib/sidebar";

type SidebarContextValue = SidebarState & {
  toggle(): void;
  /** Shows a width without saving it (while dragging). */
  previewWidth(width: number): void;
  /** Sets the width (within the limits) and saves it. */
  setWidth(width: number): void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar(): SidebarContextValue {
  const value = useContext(SidebarContext);
  if (!value) throw new Error("useSidebar needs a SidebarProvider");
  return value;
}

/**
 * The sidebar's state for the logged-in pages, starting from the cookies the server read. Changes go
 * to `<html>` at once and to the cookies; Ctrl+B / ⌘B toggles it.
 */
export function SidebarProvider({
  initial,
  children,
}: {
  initial: SidebarState;
  children: React.ReactNode;
}) {
  const [state, setState] = useState(initial);

  function update(next: SidebarState, save: boolean) {
    setState(next);
    applySidebarState(next);
    if (save) saveSidebarState(next);
  }

  function toggle() {
    const collapsed = !state.collapsed;
    update({ ...state, collapsed }, true);
    moveFocus(collapsed);
  }

  // The shortcut's listener calls the latest toggle (it closes over the current state).
  const latestToggle = useRef(toggle);
  useEffect(() => {
    latestToggle.current = toggle;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSidebarShortcut(event)) return;
      event.preventDefault();
      latestToggle.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value: SidebarContextValue = {
    ...state,
    toggle,
    previewWidth: (width) =>
      update({ ...state, width: clampSidebarWidth(width) }, false),
    setWidth: (width) =>
      update({ ...state, width: clampSidebarWidth(width) }, true),
  };
  return <SidebarContext value={value}>{children}</SidebarContext>;
}

/**
 * The focus would be lost in a sidebar that closes, or on the open button that disappears: move it to
 * the other button. A focus elsewhere in the page (Ctrl+B while reading) stays where it is.
 */
function moveFocus(collapsed: boolean) {
  const active = document.activeElement;
  const sidebar = document.getElementById(SIDEBAR_IDS.sidebar);
  const openButton = document.getElementById(SIDEBAR_IDS.open);
  const lost = collapsed
    ? sidebar?.contains(active)
    : active === openButton || active === document.body || active === null;
  if (!lost) return;
  // `<html>` already has the new class: the open button is displayed, and an opening sidebar is
  // visible at once (only closing transitions `visibility`, see `Sidebar`), so both can take focus.
  document
    .getElementById(collapsed ? SIDEBAR_IDS.open : SIDEBAR_IDS.close)
    ?.focus();
}
