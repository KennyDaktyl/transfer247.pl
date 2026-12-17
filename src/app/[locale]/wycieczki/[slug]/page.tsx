import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BreadcrumbJsonLd } from "@/components/breadcrumb-jsonld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CatalogBookingForm } from "@/components/catalog-booking-form";
import { FaqJsonLd } from "@/components/faq-jsonld";
import { MarkdownContent } from "@/components/markdown-content";
import { PhotoGallery } from "@/components/photo-gallery";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TouristTripJsonLd } from "@/components/tourist-trip-jsonld";
import { apiFetch } from "@/lib/api";
import { localizeDuration } from "@/lib/duration";
import { extractFaqPairs } from "@/lib/faq";
import { formatPrice } from "@/lib/format";
import { absoluteImageUrl } from "@/lib/images";
import { localize, localizeOwn } from "@/lib/localize";
import { pageMetadata, translatedLocales } from "@/lib/seo";
import { fillPriceTokens, tourSeoFallback } from "@/lib/seo-copy";
import { getAllRoutes, getPriceCatalog } from "@/lib/catalog";
import type { Tour } from "@/lib/types";

async function getTours(): Promise<Tour[]> {
  try {
    return await apiFetch<Tour[]>("/api/tours/");
  } catch {
    return [];
  }
}

async function getTour(slug: string): Promise<Tour | null> {
  try {
    return await apiFetch<Tour>(`/api/tours/${slug}/`);
  } catch {
    return null;
  }
}

export async function generateStaticParams() {
  const tours = await getTours();
  return tours.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const tour = await getTour(slug);
  if (!tour) return {};

  const appLocale = locale as AppLocale;
  const catalog = await getPriceCatalog();
  const fill = (text: string) => fillPriceTokens(text, appLocale, catalog, tour);
  const fallback = tourSeoFallback(localize(tour, "title", appLocale), tour, appLocale);

  return pageMetadata({
    path: `/wycieczki/${slug}`,
    locale: appLocale,
    title: fill(localizeOwn(tour, "seo_title", appLocale)) || fallback.title,
    description: fill(localizeOwn(tour, "seo_description", appLocale)) || fallback.description,
    available: translatedLocales(tour, ["title", "body"]),
  });
}

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const [t, tCrumbs, appLocale, allTours, tour, allRoutes] = await Promise.all([
    getTranslations("Tours"),
    getTranslations("Breadcrumbs"),
    getLocale() as Promise<AppLocale>,
    getTours(),
    getTour(slug),
    getAllRoutes(),
  ]);

  if (!tour) notFound();

  const catalog = { routes: allRoutes, tours: allTours };
  const fill = (text: string) => fillPriceTokens(text, appLocale, catalog, tour);
  const h1 = fill(localize(tour, "h1", appLocale) || localize(tour, "title", appLocale));
  const body = fill(localize(tour, "body", appLocale));
  const description = fill(localize(tour, "seo_description", appLocale) || localize(tour, "summary", appLocale));
  const otherTours = allTours.filter((other) => other.slug !== tour.slug);
  const galleryPhotos = tour.photos.map((photo) => ({
    src: absoluteImageUrl(photo.image),
    thumbnailSrc: absoluteImageUrl(photo.thumbnail || photo.image),
    alt: photo.caption || h1,
  }));
  // A real photo beats the generic geometric og:image fallback Service
  // would otherwise have no image at all.
  const jsonLdImage =
    tour.cover_image ?? tour.photos[0]?.image ?? tour.vehicle_prices[0]?.vehicle_cover_image ?? null;
  const faqs = extractFaqPairs(body);
  const breadcrumbItems = [
    { label: tCrumbs("home"), href: "/" },
    { label: tCrumbs("tours"), href: "/wycieczki" },
    { label: h1 },
  ];

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} locale={locale} />
      <FaqJsonLd faqs={faqs} />
      <TouristTripJsonLd
        name={h1}
        description={description}
        priceFrom={tour.price_from ? Number(tour.price_from) : undefined}
        url={`/${locale}/wycieczki/${slug}`}
        image={jsonLdImage ? absoluteImageUrl(jsonLdImage) : undefined}
        inLanguage={locale}
      />
      <SiteHeader />
      <main>
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20">
          <Breadcrumbs items={breadcrumbItems} />

          <Link href="/wycieczki" className="text-primary mt-3 inline-block text-[13px] font-medium">
            ← {t("backToIndex")}
          </Link>

          <h1 className="font-heading mt-4 text-[32px] leading-[1.1] font-semibold text-text sm:text-[42px]">
            {h1}
          </h1>

          {tour.cover_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={absoluteImageUrl(tour.cover_image)}
              alt={h1}
              width={1200}
              height={480}
              className="mt-6 h-[240px] w-full rounded-[16px] object-cover sm:h-[400px]"
            />
          ) : null}

          <div className="border-border bg-surface mt-6 rounded-[16px] border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="text-[14px] text-muted">{localizeDuration(tour.duration, appLocale)}</div>
              {tour.vehicle_prices.length > 0 ? (
                <div className="font-label text-[11px] font-semibold tracking-wide text-muted uppercase">
                  {t("priceTableHeading")}
                </div>
              ) : null}
            </div>
            {tour.vehicle_prices.length > 0 ? (
              <div className="mt-3 flex flex-col gap-2">
                {tour.vehicle_prices.map((vp) => (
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

          {tour.vehicle_prices.length > 0 ? (
            <CatalogBookingForm kind="tour" catalogSlug={tour.slug} vehiclePrices={tour.vehicle_prices} />
          ) : (
            <Link
              href="/kontakt"
              className="bg-primary hover:bg-primary-hover mt-8 inline-block rounded-[999px] px-7 py-3 text-[15px] font-medium text-white transition-colors"
            >
              {t("bookThisTour")}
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

          {otherTours.length > 0 ? (
            <div className="border-border mt-14 border-t pt-10">
              <h2 className="font-heading mb-4 text-[18px] font-semibold text-text">{t("otherTours")}</h2>
              <div className="flex flex-wrap gap-2">
                {otherTours.map((other) => (
                  <Link
                    key={other.slug}
                    href={`/wycieczki/${other.slug}`}
                    className="border-border rounded-[999px] border px-4 py-2 text-[13.5px] text-muted transition-colors hover:border-primary hover:text-text"
                  >
                    {localize(other, "title", appLocale)}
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
