import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BreadcrumbJsonLd } from "@/components/breadcrumb-jsonld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FaqJsonLd } from "@/components/faq-jsonld";
import { MarkdownContent } from "@/components/markdown-content";
import { RouteGrid } from "@/components/route-grid";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { extractFaqPairs } from "@/lib/faq";
import { localize } from "@/lib/localize";
import { groupHref, type RouteGroup } from "@/lib/route-groups";
import { fillPriceTokens } from "@/lib/seo-copy";
import type { FixedRoute, Tour } from "@/lib/types";

/** /transfery-lotniskowe/<group slug>: every route that starts in one city
 * (or at its airport), rides from the airport first, then rides to it. */
export async function RouteGroupPage({
  group,
  groups,
  appLocale,
  catalog,
}: {
  group: RouteGroup;
  groups: RouteGroup[];
  appLocale: AppLocale;
  catalog: { routes: FixedRoute[]; tours: Tour[] };
}) {
  const [t, tCrumbs, tNav] = await Promise.all([
    getTranslations("Routes"),
    getTranslations("Breadcrumbs"),
    getTranslations("Nav"),
  ]);
  const { origin } = group;
  const fill = (text: string) => fillPriceTokens(text, appLocale, catalog);
  const name = localize(origin, "name", appLocale);
  const h1 = localize(origin, "h1", appLocale) || name;
  const lead = fill(localize(origin, "lead", appLocale));
  const body = fill(localize(origin, "body", appLocale));
  const faqs = extractFaqPairs(body);
  const others = groups.filter((other) => other.origin.slug !== origin.slug && other.routes.length > 0);
  const breadcrumbItems = [
    { label: tCrumbs("home"), href: "/" },
    { label: tNav("airportRoutes"), href: "/transfery-lotniskowe" },
    { label: name },
  ];
  const sections = [
    { heading: localize(origin, "from_heading", appLocale), routes: group.fromAirport },
    { heading: localize(origin, "to_heading", appLocale), routes: group.toAirport },
  ].filter((section) => section.routes.length > 0);

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} locale={appLocale} />
      <FaqJsonLd faqs={faqs} />
      <SiteHeader />
      <main>
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20">
          <Breadcrumbs items={breadcrumbItems} />

          <Link href="/transfery-lotniskowe" className="text-primary mt-3 inline-block text-[13px] font-medium">
            ← {t("backToIndex")}
          </Link>

          <h1 className="font-heading mt-4 text-[32px] leading-[1.1] font-semibold text-text sm:text-[42px]">{h1}</h1>
          {lead ? <p className="mt-3 max-w-[640px] text-[16px] text-muted">{lead}</p> : null}
          <p className="mt-1.5 text-[12px] text-muted">{t("vatNote")}</p>

          {sections.map((section) => (
            <section key={section.heading} className="mt-10">
              {section.heading ? (
                <h2 className="font-heading text-[22px] font-semibold text-text sm:text-[26px]">{section.heading}</h2>
              ) : null}
              <RouteGrid
                routes={section.routes}
                appLocale={appLocale}
                fromLabel={t("from")}
                priceOnRequestLabel={t("priceOnRequest")}
              />
            </section>
          ))}

          {body ? (
            <div className="mt-12">
              <MarkdownContent markdown={body} locale={appLocale} />
            </div>
          ) : null}

          {others.length > 0 ? (
            <div className="border-border mt-14 border-t pt-10">
              <h2 className="font-heading mb-4 text-[18px] font-semibold text-text">{t("otherGroups")}</h2>
              <div className="flex flex-wrap gap-2">
                {others.map((other) => (
                  <Link
                    key={other.origin.slug}
                    href={groupHref(other)}
                    className="border-border rounded-[999px] border px-4 py-2 text-[13.5px] text-muted transition-colors hover:border-primary hover:text-text"
                  >
                    {localize(other.origin, "name", appLocale)}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
