import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { negotiateLocale, type Locale } from "./locale";
import { translator, type Translator } from "./messages";

/** The request's language, from `Accept-Language` (once per request). */
export const getLocale = cache(async (): Promise<Locale> =>
  negotiateLocale((await headers()).get("accept-language")),
);

export async function getTranslator(): Promise<Translator> {
  return translator(await getLocale());
}
