import type { AppLocale } from "@/i18n/routing";

const PREFIXES: [RegExp, Record<AppLocale, string>][] = [
  [/^do\s+/i, { pl: "do ", en: "up to ", de: "bis zu " }],
  [/^ok\.\s*/i, { pl: "ok. ", en: "approx. ", de: "ca. " }],
];

/** The CMS has one free-text `duration` per route/tour, written in Polish
 * ("do 10 h", "ok. 1 h 45 min – 2 h", "~25 min"). Translates its few fixed
 * words for EN/DE, so those pages don't show Polish; anything unrecognised
 * is shown as typed. */
export function localizeDuration(value: string, locale: AppLocale): string {
  let text = value.trim();
  for (const [pattern, words] of PREFIXES) text = text.replace(pattern, words[locale]);
  if (locale === "de") text = text.replace(/(\d)\s*h\b/g, "$1 Std.").replace(/(\d)\s*min\b\.?/g, "$1 Min.");
  return text;
}
