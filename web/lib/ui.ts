// Tailwind class sets for the UI primitives, copied from sandbox-rails-api-vuejs (`web/src/lib/ui.ts`, itself from
// sandbox-kmp-ktor-swift-remix), which follow the design system's Button, Input, and Card. There is no
// tailwind-merge, so callers add only classes that don't conflict with these (pick a variant or size instead). For the
// same reason the border color lives in each variant, not in the base: `border-transparent` there would beat
// outline's `border-border`. Tailwind scans this file, so every class appears here as a full literal.

const BUTTON_BASE =
  "inline-flex shrink-0 cursor-pointer items-center rounded-sm border bg-clip-padding whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0";

const FIELD =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm font-normal text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20";

const CARD =
  "flex flex-col overflow-hidden rounded-xl bg-card text-sm text-card-foreground shadow-(--ring-card)";

const BUTTON_VARIANTS = {
  /**
   * The design system's gradient: blue-700 to blue-500 at 60%, white text in both modes. 105deg is close to the iOS
   * gradient's corner-to-corner axis on a wide button; `to-br` would run nearly top to bottom.
   */
  default:
    "border-transparent bg-linear-105/srgb font-semibold from-primary-gradient-start to-primary-gradient-end to-60% text-primary-gradient-foreground hover:to-primary-gradient-end-hover active:to-primary-gradient-end-hover",
  outline:
    "border-border bg-background font-semibold text-foreground hover:bg-muted",
  ghost: "border-transparent font-medium hover:bg-muted hover:text-foreground",
  /** The solid red of deleting (the detail page's and the confirm dialog's Delete), white text. */
  destructiveSolid:
    "border-transparent bg-destructive-solid font-semibold text-destructive-solid-foreground hover:bg-destructive-solid-hover focus-visible:border-destructive-solid focus-visible:ring-destructive-solid/40",
};

/** Every button has a 6px radius (`rounded-sm`) and roomier side padding than the design system's (20px, 16px for `sm`). */
const BUTTON_SIZES = {
  /** 28px. */
  sm: "h-7 justify-center gap-1 px-4 text-[0.8rem] [&_svg]:size-3.5",
  default: "h-8 justify-center gap-1.5 px-5 text-sm",
  /** 36px: page actions, the form, the confirm dialog, the sign-in button. */
  lg: "h-9 justify-center gap-1.5 px-5 text-sm",
  icon: "size-8 justify-center",
  /** Full width, left aligned (the sidebar's Log out), with the nav links' padding so its icon lines up. */
  block: "h-8 w-full justify-start gap-1.5 px-2.5 text-sm",
};

/**
 * The design system's Link (`ui-link`): muted text that underlines on hover without changing color, and
 * the buttons' focus glow. Only the back link uses it so far (12px, 24px below).
 */
const LINK =
  "inline-flex items-center gap-1.5 rounded-sm text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

export const BACK_LINK = `${LINK} mb-6 text-xs`;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export function button(
  variant: ButtonVariant = "default",
  size: ButtonSize = "default",
): string {
  return join(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size]);
}

export function field(extra = ""): string {
  return join(FIELD, extra);
}

export function card(extra = ""): string {
  return join(CARD, extra);
}

function join(...classes: string[]): string {
  return classes.filter((value) => value !== "").join(" ");
}
