import { apiFetch } from "@/lib/api";
import { buildAlternates, translatedLocales } from "@/lib/seo";
import type { AppLocale } from "@/i18n/routing";
import type { BlogPost, ContactInfo, ContentPage, FixedRoute, Tour, Vehicle } from "@/lib/types";

/** /llms.txt (llmstxt.org): a plain-text map of the site for AI assistants
 * (ChatGPT search, Perplexity, Claude). Prices, routes, tours, guides,
 * contact details and the vehicle all come from the backend, so the file
 * never goes stale: apiFetch tags its requests, and a change in Django Admin
 * expires them (POST /api/revalidate). The hour below is only the fallback.
 * Every backend call has a fallback, so a backend outage still yields a
 * valid file with the fixed sections instead of a 500. Links use the same
 * canonical URLs as sitemap.ts (EN when translated, otherwise PL). */
export const revalidate = 3600;

const SERVED_PLACES = [
  "Kraków", "Balice", "Wieliczka", "Skawina", "Niepołomice", "Zakopane", "Katowice", "Energylandia",
];

/** English URL when the CMS object has its own English copy, else Polish:
 * the same rule sitemap.ts uses, so no link here is a noindex'd page. */
function canonicalUrl(path: string, available: readonly AppLocale[] = ["pl", "en", "de"]): string {
  const locale: AppLocale = available.includes("en") ? "en" : "pl";
  return buildAlternates(path, locale, available).canonical;
}

/** One-line plain text: no HTML/Markdown, no line breaks, no brackets that
 * would break a Markdown link label. */
function oneLine(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[*_#`[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function en(obj: object, field: string): string {
  const record = obj as Record<string, unknown>;
  const value = record[`${field}_en`] || record[`${field}_pl`];
  return oneLine(typeof value === "string" ? value : "");
}

function amount(value: string): string {
  const n = parseFloat(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/** "from 45 € (189 zł)"; "price on request" when the admin set no price. */
function priceFrom(item: { price_from: string | null; price_from_eur: string | null }): string {
  if (!item.price_from) return "price on request";
  const pln = `${amount(item.price_from)} zł`;
  return item.price_from_eur ? `from ${amount(item.price_from_eur)} € (${pln})` : `from ${pln}`;
}

/** "~1 h 30 min" -> "about 1 h 30 min", "do 6 h" -> "up to 6 h". */
function duration(value: string, kind: "ride" | "trip"): string {
  const clean = oneLine(value).replace(/^~\s*/, "").replace(/^do\s+/i, "");
  if (!clean) return "";
  return kind === "ride" ? `, about ${clean}` : `, up to ${clean}`;
}

/** Which locales a CMS content page exists in; null when it doesn't exist. */
async function contentPageLocales(slug: string): Promise<readonly AppLocale[] | null> {
  try {
    const page = await apiFetch<ContentPage>(`/api/content-pages/${slug}/`);
    return translatedLocales(page, ["title", "body"]);
  } catch {
    return null;
  }
}

function routeLine(route: FixedRoute, section: "transfery-lotniskowe" | "transfery"): string {
  const url = canonicalUrl(`/${section}/${route.slug}`, translatedLocales(route, ["h1", "body"]));
  return `- [${en(route, "name")}](${url}): ${priceFrom(route)}${duration(route.duration, "ride")}.`;
}

export async function GET() {
  const [contact, vehicles, routes, tours, posts, contactLocales, termsLocales, bikesLocales] = await Promise.all([
    apiFetch<ContactInfo>("/api/contact-info/").catch(() => null),
    apiFetch<Vehicle[]>("/api/fleet/vehicles/").catch(() => [] as Vehicle[]),
    apiFetch<FixedRoute[]>("/api/fixed-routes/").catch(() => [] as FixedRoute[]),
    apiFetch<Tour[]>("/api/tours/").catch(() => [] as Tour[]),
    apiFetch<BlogPost[]>("/api/blog/").catch(() => [] as BlogPost[]),
    contentPageLocales("kontakt-transfer247"),
    contentPageLocales("regulamin-transfer247"),
    contentPageLocales("przewoz-rowerow"),
  ]);

  const airportRoutes = routes.filter((route) => route.category === "LOTNISKO");
  const transferRoutes = routes.filter((route) => route.category === "TRANSFER");
  const englishPosts = posts.filter((post) => translatedLocales(post, ["title", "body"]).includes("en"));
  const maxSeats = Math.max(0, ...vehicles.map((vehicle) => vehicle.seats));
  const capacity = maxSeats > 0 ? `up to ${maxSeats} passengers` : "small groups";
  const vehicleNames = vehicles.map((vehicle) => oneLine(`${vehicle.name} ${vehicle.model}`)).join(", ");
  const bookingUrl = canonicalUrl("/transfery-lotniskowe");

  const lines: string[] = [
    "# transfer247.pl",
    "",
    `> Private airport transfers and day trips in Kraków, Poland, run directly by a local licensed driver (no middlemen, no taxi meter).${vehicleNames ? ` ${vehicleNames} for ${capacity} with large luggage.` : ""} Fixed price known before booking, no night or weekend surcharges, available 24/7. English spoken.`,
    "",
    "## Contact",
    "",
  ];

  if (contact) {
    const whatsapp = `https://wa.me/${contact.phone.replace(/\D/g, "")}`;
    lines.push(
      `- Phone / WhatsApp: ${contact.phone_display} (${whatsapp})`,
      `- E-mail: ${contact.email}`,
    );
  }
  lines.push(`- Online booking: ${bookingUrl}`);
  if (contact) {
    lines.push(
      `- Company: ${contact.legal_name}, NIP ${contact.nip}, ${contact.address_street}, ${contact.address_postal_code} ${contact.address_city}, Poland`,
    );
  }
  lines.push("- Licensed passenger carrier no. 5/2026, fully insured", "");

  if (airportRoutes.length > 0) {
    lines.push(
      "## Airport transfers (Kraków Balice KRK and Katowice Pyrzowice KTW)",
      "",
      `Prices are per vehicle (the whole van, ${capacity}), VAT included. Pickup from the airport includes meet & greet with a name sign and flight tracking; transfers to the airport and from the airport are separate services with separate prices.`,
      "",
      ...airportRoutes.map((route) => routeLine(route, "transfery-lotniskowe")),
      "",
    );
  }

  if (transferRoutes.length > 0) {
    lines.push("## Other one-way transfers", "", ...transferRoutes.map((route) => routeLine(route, "transfery")), "");
  }

  if (tours.length > 0) {
    lines.push("## Day trips from Kraków (driver waits on site)", "");
    for (const tour of tours) {
      const url = canonicalUrl(`/wycieczki/${tour.slug}`, translatedLocales(tour, ["title", "body"]));
      const summary = en(tour, "summary");
      lines.push(
        `- [${en(tour, "title")}](${url}): ${priceFrom(tour)}${duration(tour.duration, "trip")}.${summary ? ` ${summary}` : ""}`,
      );
    }
    lines.push("");
  }

  lines.push(
    "## Key facts",
    "",
    "- Private ride, never shared with other passengers. The same driver who answers the phone picks you up.",
  );
  for (const vehicle of vehicles) {
    lines.push(`- Vehicle: ${oneLine(`${vehicle.name} ${vehicle.model}`)}, ${vehicle.seats} passenger seats, air conditioning, room for large suitcases.`);
  }
  lines.push(
    `- Child seats on request.${bikesLocales ? ` Bike rack for up to 4 bikes (${canonicalUrl("/przewoz-rowerow", bikesLocales)}).` : ""}`,
    "- Payment: card in the car (Visa, Mastercard, contactless), BLIK, cash, or online. VAT invoice on request.",
    `- Service area: ${SERVED_PLACES.join(", ")} and the rest of Małopolska and Silesia.`,
    "",
  );

  if (englishPosts.length > 0) {
    lines.push(
      "## Guides",
      "",
      ...englishPosts.map((post) => `- [${en(post, "title")}](${canonicalUrl(`/blog/${post.slug}`, ["pl", "en"])})`),
      "",
    );
  }

  lines.push(
    "## Other languages",
    "",
    `- Polish: ${buildAlternates("", "pl").canonical}`,
    `- German: ${buildAlternates("", "de").canonical}`,
    "",
    "## Optional",
    "",
    `- [Fleet and photos](${canonicalUrl("/flota")})`,
  );
  if (termsLocales) lines.push(`- [Terms of service](${canonicalUrl("/regulamin", termsLocales)})`);
  if (contactLocales) lines.push(`- [Contact](${canonicalUrl("/kontakt", contactLocales)})`);

  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
