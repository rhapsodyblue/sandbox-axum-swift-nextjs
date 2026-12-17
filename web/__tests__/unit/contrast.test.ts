// @vitest-environment node
// (Node, not jsdom: the test reads theme.css from disk. Vitest's CSS handling empties `?raw` imports.)
import { readFileSync } from "node:fs";

// Ported from sandbox-rails-api-vuejs (`web/src/styles/contrast.test.ts`). Checks the WCAG contrast of the text colors in theme.css, in light and dark mode, so a change to
// the tokens (from the design system's "導入" section) cannot drop text below 4.5:1 unnoticed.

type RGB = [number, number, number];

const css = readFileSync(
  new URL("../../app/styles/theme.css", import.meta.url),
  "utf8",
);
const darkStart = css.indexOf(":root.dark {");

/** The custom properties set in a block of theme.css. */
function tokens(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value!.trim(),
    ]),
  );
}

const light = tokens(css.slice(css.indexOf(":root {"), darkStart));
const themes = { light, dark: { ...light, ...tokens(css.slice(darkStart)) } };

/** sRGB (0–1) of `#rrggbb` or `oklch(L% C H)`. */
function parse(value: string): RGB {
  const hex = /^#([\da-f]{6})$/i.exec(value);
  if (hex) {
    const n = Number.parseInt(hex[1]!, 16);
    return [(n >> 16) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255];
  }
  const oklch = /^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)$/.exec(value);
  if (oklch)
    return fromOklch(
      Number(oklch[1]) / 100,
      Number(oklch[2]),
      Number(oklch[3]),
    );
  throw new Error(`unsupported color: ${value}`);
}

// OKLCH → OKLab → linear sRGB → sRGB (Björn Ottosson's matrices), clamped to the gamut.
function fromOklch(l: number, c: number, hue: number): RGB {
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear: RGB = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return linear.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  }) as RGB;
}

function luminance(rgb: RGB): number {
  const [r, g, b] = rgb.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: RGB, b: RGB): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

// [text, background, where]: the text colors the screens use, on the surfaces they sit on.
const PAIRS: [string, string, string][] = [
  ["foreground", "background", "body text"],
  ["card-foreground", "card", "cards"],
  ["popover-foreground", "popover", "the confirm dialog"],
  ["brand", "background", "page headings"],
  ["brand", "card", "the task’s title"],
  ["brand", "sidebar", "the app name"],
  ["muted-foreground", "background", "subtitles, the back link"],
  ["muted-foreground", "card", "descriptions, the empty state"],
  ["secondary-foreground", "secondary", "the 404 page’s icon"],
  ["popover-foreground", "popover", "the dialog’s message"],
  ["destructive-solid-foreground", "destructive-solid", "the Delete buttons"],
  ["destructive", "background", "field errors"],
  ["destructive", "card", "alerts"],
  ["foreground", "sidebar-accent", "a task row’s title on hover"],
  ["muted-foreground", "sidebar-accent", "a task row’s description on hover"],
  ["sidebar-foreground", "sidebar", "the nav"],
  [
    "muted-foreground",
    "popover",
    "the account menu’s “Logged in as” line and theme label",
  ],
  ["sidebar-accent-foreground", "sidebar-accent", "the current nav item"],
  ["neutral-fg", "neutral-bg", "the To do badge"],
  ["attention-fg", "attention-bg", "the In progress badge"],
  ["positive-fg", "positive-bg", "the Done badge"],
];

describe.each(Object.entries(themes))("%s theme", (_, theme) => {
  const color = (name: string) => parse(theme[name] ?? `missing --${name}`);

  it.each(PAIRS)("%s on %s (%s) is at least 4.5:1", (text, background) => {
    expect(contrast(color(text), color(background))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("the Delete button’s white text on hover is at least 4.5:1 (darker, like the primary button)", () => {
    const text = color("destructive-solid-foreground");
    expect(
      contrast(text, color("destructive-solid-hover")),
    ).toBeGreaterThanOrEqual(4.5);
  });

  // The forms (sign-in, task form) sit on cards. (Light mode's tinted page background is about
  // 2.9:1, as is dark mode's popover, which holds no inputs.)
  it("the control border (input) is at least 3:1 on card", () => {
    expect(contrast(color("input"), color("card"))).toBeGreaterThanOrEqual(3);
  });

  it("the primary button’s white text meets the design system’s figures", () => {
    const text = color("primary-gradient-foreground");
    expect(
      contrast(text, color("primary-gradient-start")),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(text, color("primary-gradient-end-hover")),
    ).toBeGreaterThanOrEqual(4.5);
    // The gradient's lightest end: 4.46:1, as the design system states (about 4.6:1 behind the
    // middle of the label, which sits left of the 60% stop).
    expect(
      contrast(text, color("primary-gradient-end")),
    ).toBeGreaterThanOrEqual(4.45);
  });

  it("the required mark is at least 3:1 (it repeats the “Required field” note)", () => {
    expect(contrast(color("required"), color("card"))).toBeGreaterThanOrEqual(
      3,
    );
  });
});
