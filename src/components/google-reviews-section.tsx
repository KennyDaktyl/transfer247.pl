import { getLocale, getTranslations } from "next-intl/server";

import type { AppLocale } from "@/i18n/routing";
import { getGoogleReviews } from "@/lib/google-reviews";
import { ReviewText } from "@/components/review-text";

const INTL_LOCALE: Record<AppLocale, string> = { pl: "pl-PL", en: "en-GB", de: "de-DE" };

function Stars({ rating, label, size = 18 }: { rating: number; label: string; size?: number }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <linearGradient id={`star-${size}-${i}-${fill}`}>
                <stop offset={`${fill * 100}%`} stopColor="#F5B400" />
                <stop offset={`${fill * 100}%`} stopColor="#E3E3E3" />
              </linearGradient>
            </defs>
            <path
              fill={`url(#star-${size}-${i}-${fill})`}
              d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
            />
          </svg>
        );
      })}
    </span>
  );
}

/** "3 weeks ago" in the visitor's language, computed from publishTime
 * (Google's own relative text comes in one language only). */
function relativeTime(iso: string | null, intlLocale: string): string | null {
  if (!iso) return null;
  const days = Math.round((Date.parse(iso) - Date.now()) / 86_400_000);
  if (Number.isNaN(days)) return null;
  const rtf = new Intl.RelativeTimeFormat(intlLocale, { numeric: "auto" });
  if (Math.abs(days) < 7) return rtf.format(days, "day");
  if (Math.abs(days) < 30) return rtf.format(Math.round(days / 7), "week");
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(Math.round(days / 365), "year");
}

export async function GoogleReviewsSection() {
  const [t, locale, data] = await Promise.all([
    getTranslations("Reviews"),
    getLocale() as Promise<AppLocale>,
    getGoogleReviews(),
  ]);

  if (data.reviews.length === 0) return null;

  const intlLocale = INTL_LOCALE[locale] ?? "pl-PL";
  const reviewUrl = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL;
  const ratingText =
    data.rating !== null
      ? data.rating.toLocaleString(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : null;

  return (
    <section className="bg-surface border-border border-t" aria-labelledby="google-reviews-heading">
      <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="google-reviews-heading" className="font-heading text-[28px] font-semibold text-text sm:text-[36px]">
              {t("heading")}
            </h2>
            {ratingText && (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-heading text-[32px] font-semibold leading-none text-text">{ratingText}</span>
                <Stars rating={data.rating ?? 0} size={22} label={t("starsLabel", { rating: ratingText })} />
                <span className="text-[14px] text-muted">{t("basedOn", { count: data.userRatingCount })}</span>
              </div>
            )}
          </div>
          {data.reviewsUri && (
            <a
              href={data.reviewsUri}
              target="_blank"
              rel="noopener nofollow"
              className="text-primary text-[14px] font-medium whitespace-nowrap"
            >
              {t("seeAll")} →
            </a>
          )}
        </div>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.reviews.map((review, index) => {
            const when = relativeTime(review.publishTime, intlLocale);
            return (
              <li key={review.googleMapsUri ?? index} className="border-border bg-bg flex flex-col rounded-[16px] border p-5">
                <div className="flex items-center gap-3">
                  {review.authorPhotoUri ? (
                    // Plain <img>: Google's photo URLs must be shown as served, not re-hosted by next/image.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={review.authorPhotoUri}
                      alt=""
                      width={40}
                      height={40}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="bg-border flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-muted">
                      {review.authorName.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0">
                    {review.authorUri ? (
                      <a
                        href={review.authorUri}
                        target="_blank"
                        rel="noopener nofollow"
                        className="block truncate text-[15px] font-semibold text-text hover:underline"
                      >
                        {review.authorName}
                      </a>
                    ) : (
                      <span className="block truncate text-[15px] font-semibold text-text">{review.authorName}</span>
                    )}
                    <div className="mt-0.5 flex items-center gap-2">
                      <Stars rating={review.rating} size={14} label={t("starsLabel", { rating: review.rating })} />
                      {when && <span className="text-[12.5px] text-muted">{when}</span>}
                    </div>
                  </div>
                </div>

                <ReviewText text={review.text} moreLabel={t("showMore")} lessLabel={t("showLess")} />

                <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-[12.5px]">
                  {review.googleMapsUri && (
                    <a
                      href={review.googleMapsUri}
                      target="_blank"
                      rel="noopener nofollow"
                      className="text-primary font-medium hover:underline"
                    >
                      {t("viewOnMaps")}
                    </a>
                  )}
                  {review.flagContentUri && (
                    <a
                      href={review.flagContentUri}
                      target="_blank"
                      rel="noopener nofollow"
                      className="text-muted hover:underline"
                    >
                      {t("report")}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="text-[13px] text-muted">
            <p>{t("selectionNote")}</p>
            {/* Google Maps attribution: exact spelling, untranslated, sans-serif, 12-16px, #5E5E5E. */}
            <p className="mt-1" style={{ fontFamily: "Roboto, Arial, sans-serif", fontSize: 13, color: "#5E5E5E" }}>
              {t("source")} <span translate="no">Google Maps</span>
            </p>
          </div>
          {reviewUrl && (
            <a
              href={reviewUrl}
              target="_blank"
              rel="noopener nofollow"
              className="border-border hover:border-primary inline-flex items-center rounded-full border bg-surface px-5 py-2.5 text-[14px] font-medium text-text transition-colors"
            >
              {t("writeReview")}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
