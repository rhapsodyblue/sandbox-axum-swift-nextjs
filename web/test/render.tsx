import { render } from "@testing-library/react";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import type { Locale } from "@/lib/i18n/locale";

/** Renders a client component in a language. */
export function renderIn(locale: Locale, ui: React.ReactElement) {
  return render(<LocaleProvider locale={locale}>{ui}</LocaleProvider>);
}
