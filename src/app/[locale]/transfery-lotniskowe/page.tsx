import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BreadcrumbJsonLd } from "@/components/breadcrumb-jsonld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SiteFooter } from "@/components/site-footer";
import { RouteGrid } from "@/components/route-grid";
import { SiteHeader } from "@/components/site-header";
import { apiFetch } from "@/lib/api";
import { localize } from "@/lib/localize";
import { getRouteGroups, hasGroupPage, ungroupedRoutes, type RouteGroup } from "@/lib/route-groups";
import type { FixedRoute } from "@/lib/types";
import { getAllRoutes } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { staticPageSeo } from "@/lib/seo-copy";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  const routes = (await getAllRoutes()).filter((r) => r.category === "LOTNISKO");
  const seo = await staticPageSeo("airport", appLocale, routes);
  return pageMetadata({ path: "/transfery-lotniskowe", locale: appLocale, ...seo });
}

export default async function AirportRoutesIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tCrumbs, tNav, appLocale, allRoutes] = await Promise.all([
    getTranslations("Routes"),
    getTranslations("Breadcrumbs"),
    getTranslations("Nav"),
    getLocale() as Promise<AppLocale>,
    apiFetch<FixedRoute[]>("/api/fixed-routes/"),
  ]);

  const routes = allRoutes.filter((r) => r.category === "LOTNISKO");
  const groups = (await getRouteGroups(allRoutes)).filter((g) => g.fromAirport.length + g.toAirport.length > 0);
  // Groups with rides both ways get a full-width section; the ones with
  // rides to the airports only (Zakopane, Rzeszów, …) sit two to a row so
  // the list does not run too long.
  const twoWay = groups.filter((g) => g.fromAirport.length > 0 && g.toAirport.length > 0);
  const oneWay = groups.filter((g) => !twoWay.includes(g));
  const rest = groups.length > 0 ? ungroupedRoutes(groups, allRoutes) : routes;
  const gridLabels = { fromLabel: t("from"), priceOnRequestLabel: t("priceOnRequest") };

  const section = (group: RouteGroup, compact: boolean) => {
    const name = localize(group.origin, "name", appLocale);
    const parts = [
      { heading: localize(group.origin, "from_heading", appLocale), routes: group.fromAirport },
      { heading: localize(group.origin, "to_heading", appLocale), routes: group.toAirport },
    ].filter((part) => part.routes.length > 0);
    return (
      <section key={group.origin.slug} id={group.origin.slug} className="mt-14 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-heading text-[24px] font-semibold text-text sm:text-[28px]">{name}</h2>
          {hasGroupPage(group) ? (
            <Link
              href={`/transfery-lotniskowe/${group.origin.slug}`}
              className="text-primary text-[14px] font-medium whitespace-nowrap"
            >
              {t("backToIndex")} →
            </Link>
          ) : null}
        </div>
        {parts.map((part) => (
          <div key={part.heading} className="mt-6">
            <h3 className="font-heading text-[17px] font-semibold text-text">{part.heading}</h3>
            <RouteGrid
              routes={part.routes}
              appLocale={appLocale}
              {...gridLabels}
              headingLevel="h4"
              columns={compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}
            />
          </div>
        ))}
      </section>
    );
  };

  const breadcrumbItems = [{ label: tCrumbs("home"), href: "/" }, { label: tNav("airportRoutes") }];

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} locale={locale} />
      <SiteHeader />
      <main>
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20">
          <Breadcrumbs items={breadcrumbItems} />
          <h1 className="font-heading mt-3 text-[32px] font-semibold text-text sm:text-[42px]">
            {t("airportHeading")}
          </h1>
          <p className="mt-3 max-w-[560px] text-[16px] text-muted">{t("airportLead")}</p>
          <p className="mt-1.5 text-[12px] text-muted">{t("vatNote")}</p>

          {twoWay.map((group) => section(group, false))}

          {oneWay.length > 0 ? (
            <div className="grid gap-x-8 md:grid-cols-2">{oneWay.map((group) => section(group, true))}</div>
          ) : null}

          {rest.length > 0 ? (
            <section className="mt-14">
              {groups.length > 0 ? (
                <h2 className="font-heading text-[24px] font-semibold text-text sm:text-[28px]">
                  {t("otherAirportRoutes")}
                </h2>
              ) : null}
              <RouteGrid routes={rest} appLocale={appLocale} {...gridLabels} />
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
