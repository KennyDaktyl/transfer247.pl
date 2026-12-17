import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BreadcrumbJsonLd } from "@/components/breadcrumb-jsonld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { apiFetch } from "@/lib/api";
import { localizeDuration } from "@/lib/duration";
import { formatPrice } from "@/lib/format";
import { localize } from "@/lib/localize";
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
  const routes = (await getAllRoutes()).filter((r) => r.category === "TRANSFER");
  const seo = await staticPageSeo("transfers", appLocale, routes);
  return pageMetadata({ path: "/transfery", locale: appLocale, ...seo });
}

function RouteGrid({
  routes,
  appLocale,
  fromLabel,
  priceOnRequestLabel,
}: {
  routes: FixedRoute[];
  appLocale: AppLocale;
  fromLabel: string;
  priceOnRequestLabel: string;
}) {
  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {routes.map((route) => (
        <Link
          key={route.slug}
          href={`/transfery/${route.slug}`}
          className="border-border bg-surface block rounded-[16px] border p-6 transition-shadow hover:shadow-md"
        >
          <div className="text-[13px] font-medium text-muted">{localizeDuration(route.duration, appLocale)}</div>
          <h3 className="font-heading mt-1 text-[19px] font-semibold text-text">
            {localize(route, "name", appLocale)}
          </h3>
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

export default async function RoutesIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tCrumbs, appLocale, allRoutes] = await Promise.all([
    getTranslations("Routes"),
    getTranslations("Breadcrumbs"),
    getLocale() as Promise<AppLocale>,
    apiFetch<FixedRoute[]>("/api/fixed-routes/"),
  ]);

  // Airport transfers moved to their own URL (/transfery-lotniskowe) —
  // "lotniskowe" is a strong enough keyword to deserve a dedicated page
  // instead of a section anchored inside this one. This page is now just
  // the generic one-way-transfer category (train station, Energylandia,
  // or any future single-direction route that isn't airport-specific).
  const routes = allRoutes.filter((r) => r.category === "TRANSFER");
  const breadcrumbItems = [{ label: tCrumbs("home"), href: "/" }, { label: tCrumbs("transfers") }];

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} locale={locale} />
      <SiteHeader />
      <main>
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20">
          <Breadcrumbs items={breadcrumbItems} />
          <h1 className="font-heading mt-3 text-[32px] font-semibold text-text sm:text-[42px]">{t("heading")}</h1>
          <p className="mt-3 max-w-[560px] text-[16px] text-muted">{t("lead")}</p>
          <p className="mt-1.5 text-[12px] text-muted">{t("vatNote")}</p>

          {routes.length > 0 ? (
            <RouteGrid
              routes={routes}
              appLocale={appLocale}
              fromLabel={t("from")}
              priceOnRequestLabel={t("priceOnRequest")}
            />
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
