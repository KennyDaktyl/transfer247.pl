import { apiFetch } from "@/lib/api";
import { getGoogleReviews } from "@/lib/google-reviews";
import { absoluteImageUrl } from "@/lib/images";
import { businessId, siteUrl } from "@/lib/seo";
import type { ContactInfo, FixedRoute, ShowcasePhoto, Tour } from "@/lib/types";

const SERVED_PLACES = [
  "Kraków", "Balice", "Wieliczka", "Skawina", "Niepołomice", "Zakopane", "Katowice", "Energylandia",
];
const SERVED_REGIONS = ["Małopolska", "Śląsk"];

/** "149-799 PLN" from the live catalog's "from" prices, instead of a
 * hand-typed range that silently goes stale when prices change. */
function priceRange(items: { price_from: string | null }[]): string | undefined {
  const prices = items.map((item) => Number(item.price_from)).filter((n) => n > 0);
  if (prices.length === 0) return undefined;
  return `${Math.min(...prices)}-${Math.max(...prices)} PLN`;
}

/** The Google Business Profile on Google Maps: the link Places API returns
 * (same cached request as the homepage reviews, no extra call), else a
 * stable Maps URL built from the Place ID. Ties this site to the profile
 * that carries the reviews, for Google and AI search alike. */
function googleMapsUrl(fromApi: string | null): string | null {
  // Keep only the stable profile id (cid); the API adds a tracking param.
  const cid = fromApi ? new URL(fromApi).searchParams.get("cid") : null;
  if (cid) return `https://maps.google.com/?cid=${cid}`;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!placeId) return null;
  return `https://www.google.com/maps/search/?api=1&query=transfer247.pl&query_place_id=${encodeURIComponent(placeId)}`;
}

/** The company's own profiles elsewhere — add a new one here. */
const PROFILES = ["https://www.facebook.com/profile.php?id=61593376715840"];

export async function OrganizationJsonLd() {
  const url = siteUrl();
  const [contact, showcasePhotos, routes, tours, google] = await Promise.all([
    apiFetch<ContactInfo>("/api/contact-info/"),
    apiFetch<ShowcasePhoto[]>("/api/showcase-photos/").catch(
      () => [] as ShowcasePhoto[],
    ),
    apiFetch<FixedRoute[]>("/api/fixed-routes/").catch(() => [] as FixedRoute[]),
    apiFetch<Tour[]>("/api/tours/").catch(() => [] as Tour[]),
    getGoogleReviews(),
  ]);
  const mapsUrl = googleMapsUrl(google.googleMapsUri);
  const range = priceRange([...routes, ...tours]);
  // A real photo of the car or driver represents the business far better
  // than the code-generated geometric og:image — falls back to that only
  // when no admin-curated showcase photo exists yet.
  const heroPhoto =
    showcasePhotos.find((p) => p.category === "VEHICLE") ?? showcasePhotos.find((p) => p.category === "DRIVER");
  const data = {
    "@context": "https://schema.org",
    // LocalBusiness is itself an Organization subtype; both are listed so
    // tools that only look for "Organization" (logo, brand panel) match too.
    "@type": ["LocalBusiness", "Organization"],
    "@id": businessId(),
    name: "transfer247.pl",
    legalName: contact.legal_name,
    url,
    logo: `${url}/pl/apple-icon`,
    image: heroPhoto ? absoluteImageUrl(heroPhoto.image) : `${url}/pl/opengraph-image`,
    telephone: contact.phone,
    email: contact.email,
    taxID: contact.nip,
    address: {
      "@type": "PostalAddress",
      streetAddress: contact.address_street,
      postalCode: contact.address_postal_code,
      addressLocality: contact.address_city,
      addressCountry: contact.address_country,
    },
    areaServed: [
      ...SERVED_PLACES.map((name) => ({ "@type": "City", name })),
      ...SERVED_REGIONS.map((name) => ({ "@type": "AdministrativeArea", name })),
    ],
    ...(range ? { priceRange: range } : {}),
    // Profile links only — never the rating or reviews themselves (Google
    // ignores self-published review markup and may treat it as spam).
    ...(mapsUrl ? { hasMap: mapsUrl } : {}),
    sameAs: [...(mapsUrl ? [mapsUrl] : []), ...PROFILES],
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
      ],
      opens: "00:00",
      closes: "23:59",
    },
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
