"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { publicApiBaseUrl, withSiteHeader } from "@/lib/api";

/** A holiday entered in Admin (backend apps.bookings DaysOff); dates are inclusive, "YYYY-MM-DD". */
export type DaysOff = {
  date_from: string;
  date_to: string;
  message_pl: string;
  message_en: string;
  message_de: string;
};

/** Read in the browser, not at build/render time, so switching a period on or
 * off in Admin (or its last day passing) shows up on the next page view. */
export function useDaysOff(): DaysOff[] {
  const [periods, setPeriods] = useState<DaysOff[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${publicApiBaseUrl()}/api/days-off/`, {
      signal: controller.signal,
      cache: "no-store",
      headers: withSiteHeader(),
    })
      .then((res) => (res.ok ? res.json() : []))
      .then(setPeriods)
      // Fail open — the backend refuses these dates again on submit.
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return periods;
}

export function isDayOff(periods: DaysOff[], date: string): boolean {
  return Boolean(date) && periods.some((p) => p.date_from <= date && date <= p.date_to);
}

function formatDates(period: DaysOff, locale: string): string {
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
  const from = format.format(new Date(period.date_from));
  return period.date_from === period.date_to ? from : `${from} – ${format.format(new Date(period.date_to))}`;
}

export function DaysOffNotice({ periods }: { periods: DaysOff[] }) {
  const t = useTranslations("DaysOff");
  const locale = useLocale();
  return periods.map((period) => (
    <div
      key={`${period.date_from}-${period.date_to}`}
      role="status"
      className="mt-6 rounded-[16px] border-2 border-amber-500 bg-amber-50 p-5"
    >
      <p className="font-heading text-[17px] font-semibold text-text">
        ⚠️ {t("title")}: {formatDates(period, locale)}
      </p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-text">
        {period[`message_${locale}` as "message_pl" | "message_en" | "message_de"] || t("body")}
      </p>
    </div>
  ));
}
