import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatPrice } from "@/lib/format";
import { localize } from "@/lib/localize";
import { routeHref } from "@/lib/route-groups";
import type { FixedRoute } from "@/lib/types";

/** "Return trip" box on a route page: the same ride the other way, with its
 * price — between the price table and the booking form. */
export async function ReturnTripBox({ route, appLocale }: { route: FixedRoute; appLocale: AppLocale }) {
  const t = await getTranslations("Routes");
  return (
    <Link
      href={routeHref(route)}
      className="border-border bg-surface mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[16px] border border-dashed p-5 transition-colors hover:border-primary"
    >
      <span className="min-w-0">
        <span className="font-label block text-[11px] font-semibold tracking-wide text-muted uppercase">
          {t("returnTrip")}
        </span>
        <span className="mt-1 block text-[14px] text-muted">{t("returnTripLead")}</span>
        <span className="font-heading mt-1 block text-[16px] font-semibold text-text">
          {localize(route, "name", appLocale)}
        </span>
      </span>
      <span className="text-primary text-[15px] font-semibold whitespace-nowrap">
        {route.price_from ? `${t("from")} ${formatPrice(route.price_from, route.price_from_eur, appLocale)}` : null} →
      </span>
    </Link>
  );
}
