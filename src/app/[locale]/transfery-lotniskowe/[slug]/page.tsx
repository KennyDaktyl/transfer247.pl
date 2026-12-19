import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { Link, permanentRedirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BreadcrumbJsonLd } from "@/components/breadcrumb-jsonld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CatalogBookingForm } from "@/components/catalog-booking-form";
import { FaqJsonLd } from "@/components/faq-jsonld";
import { MarkdownContent } from "@/components/markdown-content";
import { PhotoGallery } from "@/components/photo-gallery";
import { ReturnTripBox } from "@/components/return-trip-box";
import { RouteGroupPage } from "@/components/route-group-page";
import { RouteGroupLinks } from "@/components/route-group-links";
import { ServiceJsonLd } from "@/components/service-jsonld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { apiFetch } from "@/lib/api";
import { localizeDuration } from "@/lib/duration";
import { extractFaqPairs } from "@/lib/faq";
import { formatPrice } from "@/lib/format";
import { absoluteImageUrl } from "@/lib/images";
import { localize, localizeOwn } from "@/lib/localize";
import { pageMetadata, translatedLocales } from "@/lib/seo";
import { fillPriceTokens, routeSeoFallback } from "@/lib/seo-copy";
import { getAllTours, getPriceCatalog } from "@/lib/catalog";
import { getRouteGroups, groupHref, hasGroupPage, inSentence, type RouteGroup } from "@/lib/route-groups";
import type { FixedRoute } from "@/lib/types";

const SERVED_PLACES = ["Kraków", "Balice", "Wieliczka", "Skawina", "Niepołomice", "Zakopane", "Katowice"];

async function getRoutes(): Promise<FixedRoute[]> {
  try {
    return await apiFetch<FixedRoute[]>("/api/fixed-routes/");
  } catch {
    return [];
  }
}

async function getRoute(slug: string): Promise<FixedRoute | null> {
  try {
    return await apiFetch<FixedRoute>(`/api/fixed-routes/${slug}/`);
  } catch {
    return null;
  }
}

/** Group pages share this URL space: their slugs start with "z-", which
 * route slugs may not (validated in the backend). */
const isGroupSlug = (slug: string) => slug.startsWith("z-");

async function getGroupPage(slug: string, routes: FixedRoute[]): Promise<{ group: RouteGroup | null; groups: RouteGroup[] }> {
  const groups = await getRouteGroups(routes);
  const group = groups.find((g) => g.origin.slug === slug && hasGroupPage(g)) ?? null;
  return { group, groups };
}

export async function generateStaticParams() {
  const routes = await getRoutes();
  const groups = await getRouteGroups(routes);
  return [
    ...routes.filter((r) => r.category === "LOTNISKO").map((r) => ({ slug: r.slug })),
    ...groups.filter(hasGroupPage).map((g) => ({ slug: g.origin.slug })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const appLocale = locale as AppLocale;

  if (isGroupSlug(slug)) {
    const { group } = await getGroupPage(slug, await getRoutes());
    if (!group) return {};
    const { origin } = group;
    return pageMetadata({
      path: `/transfery-lotniskowe/${slug}`,
      locale: appLocale,
      title: localizeOwn(origin, "seo_title", appLocale) || localize(origin, "h1", appLocale),
      description: localizeOwn(origin, "seo_description", appLocale) || localize(origin, "lead", appLocale),
      available: translatedLocales(origin, ["h1", "body"]),
    });
  }

  const route = await getRoute(slug);
  if (!route) return {};

  const catalog = await getPriceCatalog();
  const fill = (text: string) => fillPriceTokens(text, appLocale, catalog, route);
  const fallback = routeSeoFallback(localize(route, "name", appLocale), route, appLocale);

  return pageMetadata({
    path: `/transfery-lotniskowe/${slug}`,
    locale: appLocale,
    title: fill(localizeOwn(route, "seo_title", appLocale)) || fallback.title,
    description: fill(localizeOwn(route, "seo_description", appLocale)) || fallback.description,
    available: translatedLocales(route, ["h1", "body"]),
  });
}

export default async function AirportRouteDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  if (isGroupSlug(slug)) {
    const [appLocale, allRoutes, allTours] = await Promise.all([
      getLocale() as Promise<AppLocale>,
      getRoutes(),
      getAllTours(),
    ]);
    const { group, groups } = await getGroupPage(slug, allRoutes);
    if (!group) notFound();
    return (
      <RouteGroupPage group={group} groups={groups} appLocale={appLocale} catalog={{ routes: allRoutes, tours: allTours }} />
    );
  }

  const [t, tCrumbs, tNav, appLocale, allRoutes, route, allTours] = await Promise.all([
    getTranslations("Routes"),
    getTranslations("Breadcrumbs"),
    getTranslations("Nav"),
    getLocale() as Promise<AppLocale>,
    getRoutes(),
    getRoute(slug),
    getAllTours(),
  ]);

  if (!route) notFound();

  // The generic one-way category lives at /transfery — send anyone
  // hitting this prefix for a non-airport route to its real address.
  if (route.category !== "LOTNISKO") {
    permanentRedirect({ href: `/transfery/${slug}`, locale: appLocale });
  }

  const catalog = { routes: allRoutes, tours: allTours };
  const fill = (text: string) => fillPriceTokens(text, appLocale, catalog, route);
  const h1 = fill(localize(route, "h1", appLocale) || localize(route, "name", appLocale));
  const body = fill(localize(route, "body", appLocale));
  const description = fill(localize(route, "seo_description", appLocale)) || body.slice(0, 200);
  const groups = await getRouteGroups(allRoutes);
  const group = groups.find((g) => g.origin.slug === route.origin) ?? null;
  const groupPage = group && hasGroupPage(group) ? group : null;
  const reverseRoute = route.reverse_slug ? allRoutes.find((r) => r.slug === route.reverse_slug) : undefined;
  const galleryPhotos = route.photos.map((photo) => ({
    src: absoluteImageUrl(photo.image),
    thumbnailSrc: absoluteImageUrl(photo.thumbnail || photo.image),
    alt: photo.caption || h1,
  }));
  // A real photo of the route/vehicle beats the generic geometric og:image
  // fallback that Service would otherwise have no image at all.
  const jsonLdImage = route.photos[0]?.image ?? route.vehicle_prices[0]?.vehicle_cover_image ?? null;
  const faqs = extractFaqPairs(body);
  // The route's own destination (e.g. Warszawa) on top of the home area,
  // and for a ride to the airport the place it starts from too.
  const ownPlaces = [
    route.default_dropoff?.label?.trim(),
    route.direction === "TO_AIRPORT" ? route.default_pickup?.label?.trim() : undefined,
  ].filter((place): place is string => !!place && !SERVED_PLACES.includes(place));
  const areaServed = [...SERVED_PLACES, ...new Set(ownPlaces)];
  const breadcrumbItems = [
    { label: tCrumbs("home"), href: "/" },
    { label: tNav("airportRoutes"), href: "/transfery-lotniskowe" },
    ...(groupPage ? [{ label: localize(groupPage.origin, "name", appLocale), href: groupHref(groupPage) }] : []),
    { label: h1 },
  ];
  const backHref = group ? groupHref(group) : "/transfery-lotniskowe";
  const backLabel = group ? t("backToGroup", { group: inSentence(localize(group.origin, "name", appLocale)) }) : t("backToIndex");

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} locale={locale} />
      <FaqJsonLd faqs={faqs} />
      <ServiceJsonLd
        name={h1}
        description={description}
        areaServed={areaServed}
        priceFrom={route.price_from ? Number(route.price_from) : undefined}
        url={`/${locale}/transfery-lotniskowe/${slug}`}
        image={jsonLdImage ? absoluteImageUrl(jsonLdImage) : undefined}
        inLanguage={locale}
      />
      <SiteHeader />
      <main>
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20">
          <Breadcrumbs items={breadcrumbItems} />

          <Link href={backHref} className="text-primary mt-3 inline-block text-[13px] font-medium">
            ← {backLabel}
          </Link>

          <h1 className="font-heading mt-4 text-[32px] leading-[1.1] font-semibold text-text sm:text-[42px]">
            {h1}
          </h1>

          <div className="border-border bg-surface mt-6 rounded-[16px] border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="text-[14px] text-muted">{localizeDuration(route.duration, appLocale)}</div>
              {route.vehicle_prices.length > 0 ? (
                <div className="font-label text-[11px] font-semibold tracking-wide text-muted uppercase">
                  {t("priceTableHeading")}
                </div>
              ) : null}
            </div>
            {route.vehicle_prices.length > 0 ? (
              <div className="mt-3 flex flex-col gap-2">
                {route.vehicle_prices.map((vp) => (
                  <Link
                    key={vp.vehicle_id}
                    href={`/flota#vehicle-${vp.vehicle_id}`}
                    className="flex items-center justify-between gap-4 border-t border-dashed border-border pt-2 first:border-t-0 first:pt-0"
                  >
                    <span className="text-[14px] text-text underline decoration-border underline-offset-2 hover:decoration-text">
                      {vp.vehicle_name} <span className="text-muted">· {vp.vehicle_seats} os.</span>
                    </span>
                    <span className="text-[15px] font-semibold whitespace-nowrap text-text">
                      {t("from")} {formatPrice(vp.price, vp.price_eur, appLocale)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[14px] text-muted">{t("priceOnRequest")}</p>
            )}
            <p className="mt-3 text-[12px] text-muted">{t("vatNote")}</p>
          </div>

          {reverseRoute ? <ReturnTripBox route={reverseRoute} appLocale={appLocale} /> : null}

          {route.vehicle_prices.length > 0 ? (
            <CatalogBookingForm
              kind="route"
              catalogSlug={route.slug}
              vehiclePrices={route.vehicle_prices}
              defaultPickup={route.default_pickup}
              defaultDropoff={route.default_dropoff}
            />
          ) : (
            <Link
              href="/kontakt"
              className="bg-primary hover:bg-primary-hover mt-8 inline-block rounded-[999px] px-7 py-3 text-[15px] font-medium text-white transition-colors"
            >
              {t("bookThisRoute")}
            </Link>
          )}

          <div className="mt-10">
            <MarkdownContent markdown={body} locale={appLocale} />
          </div>

          {galleryPhotos.length > 0 ? (
            <div className="border-border mt-10 border-t pt-10">
              <h2 className="font-heading mb-4 text-[18px] font-semibold text-text">{t("gallery")}</h2>
              <PhotoGallery photos={galleryPhotos} />
            </div>
          ) : null}

          <RouteGroupLinks route={route} groups={groups} allRoutes={allRoutes} appLocale={appLocale} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
