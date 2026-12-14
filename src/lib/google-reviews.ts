/** Google reviews of the transfer247.pl Business Profile, fetched server-side
 * from Places API (New). The API key never reaches the browser.
 *
 * Google Maps Platform terms: don't store reviews (no DB, no files) — only the
 * Place ID may be kept permanently. Next's fetch cache holds the response for
 * REVIEWS_CACHE_SECONDS, which also caps the billed calls (~720/month). */

export type GoogleReview = {
  rating: number;
  text: string;
  publishTime: string | null;
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
  googleMapsUri: string | null;
  flagContentUri: string | null;
};

export type GoogleReviewsData = {
  rating: number | null;
  userRatingCount: number;
  googleMapsUri: string | null;
  reviewsUri: string | null;
  reviews: GoogleReview[];
};

const EMPTY: GoogleReviewsData = {
  rating: null,
  userRatingCount: 0,
  googleMapsUri: null,
  reviewsUri: null,
  reviews: [],
};

const REVIEWS_CACHE_SECONDS = 3600;
/** Only reviews with at least this many stars are shown. The section says so
 * in a visible note, as Google's attribution policy requires. */
export const MIN_REVIEW_RATING = 5;
const FIELD_MASK = "id,rating,userRatingCount,googleMapsUri,googleMapsLinks.reviewsUri,reviews";

type PlacesReview = {
  rating?: number;
  text?: { text?: string };
  originalText?: { text?: string };
  publishTime?: string;
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  googleMapsUri?: string;
  flagContentUri?: string;
};

type PlacesResponse = {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  googleMapsLinks?: { reviewsUri?: string };
  reviews?: PlacesReview[];
};

export async function getGoogleReviews(): Promise<GoogleReviewsData> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!apiKey || !placeId) return EMPTY;

  try {
    // One request for all locales: original review text (mostly Polish) is
    // the same on /pl, /en and /de, so the cache is shared and billing stays
    // at one call per hour.
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=pl`,
      {
        headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK },
        next: { revalidate: REVIEWS_CACHE_SECONDS, tags: ["google-reviews"] },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) {
      console.warn(`[google-reviews] Places API responded ${res.status}`);
      return EMPTY;
    }
    const data = (await res.json()) as PlacesResponse;

    const reviews: GoogleReview[] = (data.reviews ?? [])
      .map((r) => ({
        rating: r.rating ?? 0,
        text: (r.originalText?.text ?? r.text?.text ?? "").trim(),
        publishTime: r.publishTime ?? null,
        authorName: r.authorAttribution?.displayName ?? "",
        authorUri: r.authorAttribution?.uri ?? null,
        authorPhotoUri: r.authorAttribution?.photoUri ?? null,
        googleMapsUri: r.googleMapsUri ?? null,
        flagContentUri: r.flagContentUri ?? null,
      }))
      // Order is kept as Google returns it (by relevance).
      .filter((r) => r.rating >= MIN_REVIEW_RATING && r.text && r.authorName);

    return {
      rating: data.rating ?? null,
      userRatingCount: data.userRatingCount ?? 0,
      googleMapsUri: data.googleMapsUri ?? null,
      reviewsUri: data.googleMapsLinks?.reviewsUri ?? data.googleMapsUri ?? null,
      reviews,
    };
  } catch (error) {
    console.warn("[google-reviews] Places API request failed", (error as Error).name);
    return EMPTY;
  }
}
