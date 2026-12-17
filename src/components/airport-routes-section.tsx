import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { localizeDuration } from "@/lib/duration";
import { formatPrice } from "@/lib/format";
import { localize } from "@/lib/localize";
import type { FixedRoute } from "@/lib/types";
import type { AppLocale } from "@/i18n/routing";

/** Homepage teaser for airport transfers — kept as its own section (mirrors
 * the standalone /transfery-lotniskowe page) so this brand's flagship,
 * highest-volume keyword gets top billing on the homepage instead of being
 * mixed into the generic one-way-transfer grid below it. */
export async function AirportRoutesSection() {
  const [t, locale, routes] = await Promise.all([
    getTranslations("Routes"),
    getLocale() as Promise<AppLocale>,
    apiFetch<FixedRoute[]>("/api/fixed-routes/"),
  ]);

  const airportRoutes = routes.filter((r) => r.category === "LOTNISKO");
  if (airportRoutes.length === 0) return null;

  // An in-copy link with the exact search phrase as anchor text — the nav
  // and the cards below only carry the short route names. Both directions
  // are named, since "z lotniska" and "na lotnisko" are separate pages,
  // prices, and searches.
  const fromAirport = airportRoutes.find((r) => r.slug === "balice-krakow");
  const toAirport = airportRoutes.find((r) => r.slug === "transfer-na-lotnisko-balice");
  const linkClass = "text-primary font-medium underline decoration-primary/40 underline-offset-2 hover:decoration-primary";

  return (
    <section id="lotniskowe" className="bg-bg scroll-mt-20">
      <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-[28px] font-semibold text-text sm:text-[36px]">
              {t("airportHeading")}
            </h2>
            <p className="mt-3 max-w-[560px] text-[15px] text-muted sm:text-[16px]">{t("airportLead")}</p>
            {fromAirport?.price_from && toAirport?.price_from ? (
              <p className="mt-2 max-w-[640px] text-[15px] text-muted sm:text-[16px]">
                {t.rich("airportIntro", {
                  fromPrice: formatPrice(fromAirport.price_from, fromAirport.price_from_eur, locale),
                  toPrice: formatPrice(toAirport.price_from, toAirport.price_from_eur, locale),
                  from: (chunks) => (
                    <Link href="/transfery-lotniskowe/balice-krakow" className={linkClass}>
                      {chunks}
                    </Link>
                  ),
                  to: (chunks) => (
                    <Link href="/transfery-lotniskowe/transfer-na-lotnisko-balice" className={linkClass}>
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            ) : null}
            <p className="mt-1.5 text-[12px] text-muted">{t("vatNote")}</p>
          </div>
          <Link href="/transfery-lotniskowe" className="text-primary text-[14px] font-medium whitespace-nowrap">
            {t("backToIndex")} →
          </Link>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {airportRoutes.map((route) => (
            <Link
              key={route.slug}
              href={`/transfery-lotniskowe/${route.slug}`}
              aria-label={localize(route, "h1", locale) || localize(route, "name", locale)}
              className="border-border bg-surface block rounded-[16px] border p-6 transition-shadow hover:shadow-md"
            >
              <div className="text-[13px] font-medium text-muted">{localizeDuration(route.duration, locale)}</div>
              <h3 className="font-heading mt-1 text-[19px] font-semibold text-text">
                {localize(route, "name", locale)}
              </h3>

              <div className="border-border mt-5 border-t pt-4">
                {route.price_from ? (
                  <div className="text-[17px] font-semibold text-text">
                    {t("from")} {formatPrice(route.price_from, route.price_from_eur, locale)}
                  </div>
                ) : (
                  <div className="text-[14px] text-muted">{t("priceOnRequest")}</div>
                )}
                {route.vehicle_prices.length > 1 ? (
                  <div className="mt-1 text-[12.5px] text-muted">
                    {route.vehicle_prices.length} {t("vehicleOptions")}
                  </div>
                ) : null}
              </div>

              <div className="text-primary mt-4 text-[13.5px] font-medium">{t("seeDetails")} →</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
