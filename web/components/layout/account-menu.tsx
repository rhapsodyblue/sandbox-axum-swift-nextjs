"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { useSidebar } from "@/components/layout/sidebar-provider";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import type { Theme } from "@/lib/theme";
import { ACCOUNT_BUTTON, AVATAR, button, MENU_PANEL } from "@/lib/ui";

type Props = {
  /** The email address (or the display name when there is none). */
  account: string;
  admin: boolean;
  theme: Theme;
  /** The `logOut` Server Action (a prop: tests pass their own). */
  logOut: () => Promise<void>;
};

/**
 * The design system's account menu, like Todoist's (ported from sandbox-rails-api-vuejs): a button with
 * the avatar and the name at the bottom of the sidebar (the avatar alone at the right of the top bar
 * below 768px) opens a panel with "Logged in as EMAIL (admin)", the theme choice, and Log out (ghost,
 * never red).
 *
 * The panel is a disclosure, not a `role="menu"`: it holds a radio group, so Tab moves through it. A
 * click outside, Escape (which returns the focus to the button), a page change, and closing the
 * sidebar close it; choosing a theme leaves it open so the change shows at once. It stays mounted
 * (`hidden` while closed), so the theme switcher keeps its choice between openings.
 */
export function AccountMenu({ account, admin, theme, logOut }: Props) {
  const { t, tParts } = useTranslator();
  const { collapsed } = useSidebar();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [before, after] = tParts(
    admin ? "Logged in as {email} (admin)" : "Logged in as {email}",
  );

  // A page change or a closed sidebar closes the menu (the layout stays mounted across pages).
  const [closedFor, setClosedFor] = useState({ pathname, collapsed });
  if (closedFor.pathname !== pathname || closedFor.collapsed !== collapsed) {
    setClosedFor({ pathname, collapsed });
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={root}
      className="max-md:absolute max-md:top-2.5 max-md:right-4 md:absolute md:inset-x-3 md:bottom-4 md:border-t md:border-sidebar-border md:pt-3"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <div
        id={panelId}
        hidden={!open}
        className={`${MENU_PANEL} absolute z-50 max-md:top-full max-md:right-0 max-md:mt-2 max-md:w-64 md:inset-x-0 md:bottom-full md:mb-2`}
      >
        <p className="truncate px-2 py-1.5 text-xs text-muted-foreground">
          {before}
          <span className="font-medium text-popover-foreground">{account}</span>
          {after}
        </p>
        <hr className="-mx-1.5 my-1.5 border-border" />
        <p
          className="px-2 pt-0.5 pb-1.5 text-xs font-medium text-muted-foreground"
          aria-hidden="true"
        >
          {t("Theme")}
        </p>
        <ThemeSwitcher initial={theme} />
        <hr className="-mx-1.5 my-1.5 border-border" />
        <form action={logOut}>
          <button type="submit" className={button("ghost", "block")}>
            <LogOut size={16} aria-hidden="true" />
            {t("Log out")}
          </button>
        </form>
      </div>
      <button
        ref={trigger}
        type="button"
        className={ACCOUNT_BUTTON}
        aria-label={t("Account menu")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <span className={AVATAR} aria-hidden="true">
          {account.charAt(0)}
        </span>
        <span className="min-w-0 flex-1 truncate text-left max-md:hidden">
          {account}
        </span>
        <ChevronsUpDown
          size={16}
          className="shrink-0 text-muted-foreground max-md:hidden"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
