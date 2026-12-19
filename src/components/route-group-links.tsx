import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { localize } from "@/lib/localize";
import { groupHref, routeHref, type RouteGroup } from "@/lib/route-groups";
import type { FixedRoute } from "@/lib/types";

const CHIP =
  "border-border rounded-[999px] border px-4 py-2 text-[13.5px] text-muted transition-colors hover:border-primary hover:text-text";

/** "Other routes" at the bottom of a route page: the rest of its own group
 * first, then the other groups. A route with no group (or groups not
 * loaded) lists the other routes of its own section, as before. */
export async function RouteGroupLinks({
  route,
  groups,
  allRoutes,
  appLocale,
}: {
  route: FixedRoute;
  groups: RouteGroup[];
  allRoutes: FixedRoute[];
  appLocale: AppLocale;
}) {
  const t = await getTranslations("Routes");
  const group = groups.find((g) => g.origin.slug === route.origin);
  const siblings = group
    ? group.routes.filter((r) => r.slug !== route.slug)
    : allRoutes.filter((r) => r.category === route.category && r.slug !== route.slug);
  const otherGroups = groups.filter((g) => g !== group && g.routes.length > 0);
  if (siblings.length === 0 && otherGroups.length === 0) return null;

  return (
    <div className="border-border mt-14 border-t pt-10">
      {siblings.length > 0 ? (
        <>
          <h2 className="font-heading mb-4 text-[18px] font-semibold text-text">{t("otherRoutes")}</h2>
          <div className="flex flex-wrap gap-2">
            {siblings.map((r) => (
              <Link key={r.slug} href={routeHref(r)} className={CHIP}>
                {localize(r, "name", appLocale)}
              </Link>
            ))}
          </div>
        </>
      ) : null}
      {otherGroups.length > 0 ? (
        <>
          <h2 className={`font-heading mb-4 text-[18px] font-semibold text-text ${siblings.length > 0 ? "mt-8" : ""}`}>
            {t("otherGroups")}
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherGroups.map((g) => (
              <Link key={g.origin.slug} href={groupHref(g)} className={CHIP}>
                {localize(g.origin, "name", appLocale)}
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
