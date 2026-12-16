/** The languages the pages are written in: English (the development language) and Japanese. */
export const LOCALES = ["en", "ja"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/**
 * The most preferred language of an `Accept-Language` header that is Japanese or English; English when
 * there is none. There is no switcher (like the kmp and rails-api-vuejs web apps).
 */
export function negotiateLocale(
  acceptLanguage: string | null | undefined,
): Locale {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params
        .map((param) => param.trim())
        .find((param) => param.startsWith("q="));
      const quality = q ? Number(q.slice(2)) : 1;
      return {
        tag: tag.trim().toLowerCase(),
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .filter(({ tag, quality }) => tag !== "" && quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of ranked) {
    const match = LOCALES.find((locale) => locale === tag.split("-")[0]);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}
