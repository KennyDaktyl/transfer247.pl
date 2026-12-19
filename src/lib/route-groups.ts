import { apiFetch } from "@/lib/api";
import type { FixedRoute, RouteOrigin } from "@/lib/types";

/** Route groups by starting city, in display order. A failed backend call
 * yields no groups: pages then fall back to their flat lists. */
export async function getRouteOrigins(): Promise<RouteOrigin[]> {
  return apiFetch<RouteOrigin[]>("/api/route-origins/").catch(() => []);
}

export type RouteGroup = {
  origin: RouteOrigin;
  /** All of the group's routes, airport and plain transfers alike (e.g.
   * dworzec-balice, a TRANSFER, belongs to "Z Krakowa"). */
  routes: FixedRoute[];
  fromAirport: FixedRoute[];
  toAirport: FixedRoute[];
};

const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;

/** Routes per group, groups in their order; routes with no group (or no
 * direction) are left out — see `ungroupedRoutes`. */
export function groupRoutes(origins: RouteOrigin[], routes: FixedRoute[]): RouteGroup[] {
  return [...origins].sort(byOrder).map((origin) => {
    const own = routes.filter((route) => route.origin === origin.slug).sort(byOrder);
    return {
      origin,
      routes: own,
      fromAirport: own.filter((route) => route.direction === "FROM_AIRPORT"),
      toAirport: own.filter((route) => route.direction === "TO_AIRPORT"),
    };
  });
}

/** Airport routes no group lists — shown as "other routes" so none drops off
 * the index while it waits for a group in Admin. */
export function ungroupedRoutes(groups: RouteGroup[], routes: FixedRoute[]): FixedRoute[] {
  const listed = new Set(groups.flatMap((group) => [...group.fromAirport, ...group.toAirport]).map((r) => r.slug));
  return routes.filter((route) => route.category === "LOTNISKO" && !listed.has(route.slug)).sort(byOrder);
}

/** A group gets its own page once it has at least two routes and its own
 * (Polish) copy. With one route the page would only repeat that route's
 * page and compete with it for the same search. EN/DE without their own
 * copy render the Polish one with noindex, like route pages. */
export function hasGroupPage(group: RouteGroup): boolean {
  return group.routes.length >= 2 && group.origin.h1_pl.trim() !== "" && group.origin.body_pl.trim() !== "";
}

export function routeHref(route: Pick<FixedRoute, "slug" | "category">): string {
  return route.category === "LOTNISKO" ? `/transfery-lotniskowe/${route.slug}` : `/transfery/${route.slug}`;
}

/** The group's page, or its section on the index while it has none. */
export function groupHref(group: RouteGroup): string {
  return hasGroupPage(group)
    ? `/transfery-lotniskowe/${group.origin.slug}`
    : `/transfery-lotniskowe#${group.origin.slug}`;
}

/** The "Airport transfers" menu: the first group's two headline routes
 * (from and to its airport), then one link per group instead of every
 * route — 20-odd routes are too many for a dropdown. With no groups (or
 * the backend down) it falls back to the flat list of airport routes. */
export function airportNavItems(
  groups: RouteGroup[],
  routes: FixedRoute[],
  label: (obj: FixedRoute | RouteOrigin) => string,
): { href: string; label: string; dividerBefore?: boolean }[] {
  const listed = groups.filter((group) => group.routes.length > 0);
  if (listed.length === 0) {
    return routes.filter((r) => r.category === "LOTNISKO").map((r) => ({ href: routeHref(r), label: label(r) }));
  }
  const headline = [listed[0].fromAirport[0], listed[0].toAirport[0]].filter((r): r is FixedRoute => !!r);
  return [
    ...headline.map((r) => ({ href: routeHref(r), label: label(r) })),
    ...listed.map((group, index) => ({
      href: groupHref(group),
      label: label(group.origin),
      dividerBefore: index === 0 && headline.length > 0,
    })),
  ];
}

/** Everything a page needs about the groups, fetched once. */
export async function getRouteGroups(routes: FixedRoute[]): Promise<RouteGroup[]> {
  return groupRoutes(await getRouteOrigins(), routes);
}

/** A group's name inside a sentence: "All routes " + "from Krakow" —
 * the name ("From Krakow", "Z Krakowa", "Ab Krakau") with a lower-case
 * first letter. */
export function inSentence(name: string): string {
  return name.charAt(0).toLocaleLowerCase() + name.slice(1);
}

/** The city alone, for a list of cities: "Z Zakopanego" -> "Zakopanego",
 * "From Zakopane" -> "Zakopane", "Ab Breslau" -> "Breslau". */
export function cityName(name: string): string {
  return name.replace(/^\S+\s+/, "");
}
