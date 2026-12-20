"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import {
  WARSAW_TZ,
  cityFromTimeZone,
  dateIn,
  differsFromWarsaw,
  formatDayIn,
  formatTimeIn,
  warsawLocalToDate,
} from "@/lib/warsaw-time";

const noSubscribe = () => () => {};

/** Browser time zone, or null during SSR and hydration — so the server HTML
 * (rendered in the server's zone) never disagrees with the client's. */
function useClientTimeZone(): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    () => null,
  );
}

function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Fixed line under the "Time" label: the time is Polish time. */
export function WarsawTimeHint() {
  const t = useTranslations("WarsawTime");
  return <span className="text-[11.5px] text-muted">{t("hint")}</span>;
}

/** Yellow box shown only to customers whose clock differs from the Polish
 * one: what the picked Polish time is in their own zone (or, before a time
 * is picked, what time it is for them now). */
export function WarsawTimeNotice({ date, time }: { date: string; time: string }) {
  const t = useTranslations("WarsawTime");
  const locale = useLocale();
  const clientTz = useClientTimeZone();
  const now = useNow(30_000);
  if (!clientTz) return null;

  const picked = date && time ? warsawLocalToDate(date, time) : null;
  const moment = picked && !Number.isNaN(picked.getTime()) ? picked : null;
  if (!differsFromWarsaw(clientTz, moment ?? now)) return null;

  const city = cityFromTimeZone(clientTz);
  let message: string;
  if (moment) {
    const localTime = formatTimeIn(moment, clientTz, locale);
    const sameDay = dateIn(moment, clientTz) === dateIn(moment, WARSAW_TZ);
    message = t("noticeConverted", {
      warsaw: time,
      local: sameDay ? localTime : `${formatDayIn(moment, clientTz)}, ${localTime}`,
      city,
    });
  } else {
    message = t("noticeNow", {
      now: formatTimeIn(now, clientTz, locale),
      warsawNow: formatTimeIn(now, WARSAW_TZ, locale),
      city,
    });
  }

  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-[13.5px] leading-snug font-semibold text-amber-900"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="mt-px h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{message}</span>
    </div>
  );
}
