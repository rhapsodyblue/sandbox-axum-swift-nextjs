import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { InlineScript } from "@/components/layout/inline-script";
import { getLocale } from "@/lib/i18n/server";
import { parseTheme, THEME_COOKIE, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: "%s · Task Manager", default: "Task Manager" },
};

/**
 * `<html lang>` follows the request's language (the design system requires it; it picks the Japanese
 * glyphs for kanji). The theme cookie decides `dark` for Light / Dark; with System, the inline script
 * toggles it before the first paint, so React must not complain about the class it adds.
 */
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang={locale}
      className={theme === "dark" ? "dark" : undefined}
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
