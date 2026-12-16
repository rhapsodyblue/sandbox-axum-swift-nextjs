import { Mountain } from "lucide-react";

/**
 * The app mark from the design system: a rounded square filled with the brand gradient (blue-700 to
 * sky-blue at 135°) and Lucide's "mountain" in white with a 3px stroke, half the square's size.
 * `large` is the login card's 44px mark; the sidebar's is 28px.
 */
export function AppMark({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center bg-linear-135 from-blue-700 to-sky-blue text-brand-foreground ${
        large ? "size-11 rounded-xl" : "size-7 rounded-lg"
      }`}
      aria-hidden="true"
    >
      <Mountain size={large ? 22 : 14} strokeWidth={3} />
    </span>
  );
}
