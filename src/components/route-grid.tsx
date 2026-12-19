import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { localizeDuration } from "@/lib/duration";
import { formatPrice } from "@/lib/format";
import { localize } from "@/lib/localize";
import { routeHref } from "@/lib/route-groups";
import type { FixedRoute } from "@/lib/types";

/** Route cards: duration, name, "from" price — the index, group pages and
 * anywhere else routes are listed as a grid. */
export function RouteGrid({
  routes,
  appLocale,
  fromLabel,
  priceOnRequestLabel,
  headingLevel = "h3",
  columns = "sm:grid-cols-2 lg:grid-cols-3",
}: {
  routes: FixedRoute[];
  appLocale: AppLocale;
  fromLabel: string;
  priceOnRequestLabel: string;
  headingLevel?: "h3" | "h4";
  columns?: string;
}) {
  const Heading = headingLevel;
  return (
    <div className={`mt-5 grid gap-5 ${columns}`}>
      {routes.map((route) => (
        <Link
          key={route.slug}
          href={routeHref(route)}
          className="border-border bg-surface block rounded-[16px] border p-6 transition-shadow hover:shadow-md"
        >
          <div className="text-[13px] font-medium text-muted">{localizeDuration(route.duration, appLocale)}</div>
          <Heading className="font-heading mt-1 text-[19px] font-semibold text-text">
            {localize(route, "name", appLocale)}
          </Heading>
          <div className="mt-4 text-[15px] font-semibold text-text">
            {route.price_from ? (
              <>
                {fromLabel} {formatPrice(route.price_from, route.price_from_eur, appLocale)}
              </>
            ) : (
              <span className="font-normal text-muted">{priceOnRequestLabel}</span>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
