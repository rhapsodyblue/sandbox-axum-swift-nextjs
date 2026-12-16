import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { InlineScript } from "@/components/layout/inline-script";
import { getLocale } from "@/lib/i18n/server";
import { getSidebarState } from "@/lib/sidebar-server";
import { parseTheme, THEME_COOKIE, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: "%s · Task Manager", default: "Task Manager" },
};

/**
 * `<html lang>` follows the request's language (the design system requires it; it picks the Japanese
 * glyphs for kanji). The theme cookie decides `dark` for Light / Dark; with System, the inline script
 * toggles it before the first paint, so React must not complain about the class it adds. The sidebar's
 * cookies give `sidebar-collapsed` and `--sidebar-width` (`lib/sidebar.ts`), which the client changes.
 */
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  const sidebar = getSidebarState(cookieStore);
  const classes = [
    theme === "dark" && "dark",
    sidebar.collapsed && "sidebar-collapsed",
  ].filter(Boolean);
  return (
    <html
      lang={locale}
      className={classes.length > 0 ? classes.join(" ") : undefined}
      style={{ "--sidebar-width": `${sidebar.width}px` } as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
