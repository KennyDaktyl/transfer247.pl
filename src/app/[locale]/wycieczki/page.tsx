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
import { TourCardImage } from "@/components/tour-card-image";
import type { Tour } from "@/lib/types";
import { getAllTours } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { staticPageSeo } from "@/lib/seo-copy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  const seo = await staticPageSeo("tours", appLocale, await getAllTours());
  return pageMetadata({ path: "/wycieczki", locale: appLocale, ...seo });
}

export default async function ToursIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tCrumbs, appLocale, tours] = await Promise.all([
    getTranslations("Tours"),
    getTranslations("Breadcrumbs"),
    getLocale() as Promise<AppLocale>,
    apiFetch<Tour[]>("/api/tours/"),
  ]);

  const breadcrumbItems = [{ label: tCrumbs("home"), href: "/" }, { label: tCrumbs("tours") }];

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

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {tours.map((tour, index) => (
              <Link
                key={tour.slug}
                href={`/wycieczki/${tour.slug}`}
                className="border-border bg-surface block overflow-hidden rounded-[16px] border transition-shadow hover:shadow-md"
              >
                <TourCardImage
                  tour={tour}
                  alt={localize(tour, "h1", appLocale) || localize(tour, "title", appLocale)}
                  eager={index < 2}
                />
                <div className="p-6">
                  <div className="text-secondary text-[13px] font-medium">{localizeDuration(tour.duration, appLocale)}</div>
                  <h2 className="font-heading mt-1 text-[20px] font-semibold text-text">
                    {localize(tour, "title", appLocale)}
                  </h2>
                  <p className="mt-2 text-[14px] text-muted">{localize(tour, "summary", appLocale)}</p>
                  <div className="mt-4 text-[15px] font-semibold text-text">
                    {tour.price_from ? (
                      <>
                        {t("from")} {formatPrice(tour.price_from, tour.price_from_eur, appLocale)}
                      </>
                    ) : (
                      <span className="font-normal text-muted">{t("priceOnRequest")}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
