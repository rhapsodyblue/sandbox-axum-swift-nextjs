"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslator } from "@/components/i18n/locale-provider";
import {
  DARK_QUERY,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE_SECONDS,
  type Theme,
} from "@/lib/theme";

const OPTIONS = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
] as const;

function systemPrefersDark(): boolean {
  return typeof matchMedia === "function" && matchMedia(DARK_QUERY).matches;
}

function apply(choice: Theme) {
  const dark =
    choice === "dark" || (choice === "system" && systemPrefersDark());
  document.documentElement.classList.toggle("dark", dark);
}

function save(choice: Theme) {
  document.cookie =
    choice === "system"
      ? `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
      : `${THEME_COOKIE}=${choice}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

/**
 * The theme choice in the sidebar's account section: System, Light, Dark as one segmented control (the
 * design system's ThemeSwitcher; markup and classes from sandbox-rails-api-vuejs). It is a radio group:
 * Tab reaches the chosen option, the arrow keys move the choice, and it applies at once.
 */
export function ThemeSwitcher({
  initial,
  className = "",
}: {
  initial: Theme;
  className?: string;
}) {
  const { t } = useTranslator();
  const [theme, setTheme] = useState<Theme>(initial);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // With System, follow the OS when it switches between light and dark.
  useEffect(() => {
    if (theme !== "system" || typeof matchMedia !== "function") return;
    const media = matchMedia(DARK_QUERY);
    const onChange = () => apply("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  function choose(choice: Theme) {
    setTheme(choice);
    save(choice);
    apply(choice);
  }

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const step = (
      { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<
        string,
        number
      >
    )[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    choose(OPTIONS[next].value);
    buttons.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={t("Theme")}
      className={`flex gap-0.5 rounded-lg border border-sidebar-border p-0.5 ${className}`}
    >
      {OPTIONS.map(({ value, label, Icon }, index) => (
        <button
          key={value}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="radio"
          aria-checked={theme === value}
          tabIndex={theme === value ? 0 : -1}
          className="inline-flex h-7 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-sidebar-accent aria-checked:text-sidebar-accent-foreground [&_svg]:shrink-0"
          onClick={() => choose(value)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          <Icon size={14} aria-hidden="true" />
          <span className="truncate">{t(label)}</span>
        </button>
      ))}
    </div>
  );
}
