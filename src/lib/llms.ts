import { apiFetch } from "@/lib/api";
import { localizeDuration } from "@/lib/duration";
import { extractFaqPairs, type FaqPair } from "@/lib/faq";
import { getRouteGroups, hasGroupPage } from "@/lib/route-groups";
import { buildAlternates, siteUrl, translatedLocales } from "@/lib/seo";
import { fillPriceTokens } from "@/lib/seo-copy";
import type { AppLocale } from "@/i18n/routing";
import type { BlogPost, ContactInfo, ContentPage, FixedRoute, Tour, Vehicle } from "@/lib/types";

/** Shared builder of /llms.txt (short index) and /llms-full.txt (every
 * route and tour with its full description and FAQ), per llmstxt.org.
 * Everything that can change lives in the backend and is read here:
 * prices, durations, descriptions, FAQ, contact, the vehicle. apiFetch tags
 * its requests, so a change in Django Admin expires both files at once
 * (POST /api/revalidate). Every call has a fallback: a backend outage
 * yields the fixed sections, never a 500. Links follow sitemap.ts: English
 * when the CMS object has its own English copy, otherwise Polish. */

const SERVED_PLACES = [
  "Kraków", "Balice", "Wieliczka", "Skawina", "Niepołomice", "Zakopane", "Katowice", "Energylandia",
];

/** Cities linked by the long-distance routes with both airports (Kraków-Balice, Katowice-Pyrzowice). */
const LONG_DISTANCE_PLACES = ["Warszawa (Warsaw)", "Wrocław", "Rzeszów"];

/** How many FAQ entries the short /llms.txt carries; /llms-full.txt has
 * every FAQ inside each route's and trip's own section. */
const SHORT_FAQ_LIMIT = 10;

type Catalog = { routes: FixedRoute[]; tours: Tour[] };

type LlmsData = Catalog & {
  contact: ContactInfo | null;
  vehicles: Vehicle[];
  posts: BlogPost[];
  contactLocales: readonly AppLocale[] | null;
  termsLocales: readonly AppLocale[] | null;
  bikesLocales: readonly AppLocale[] | null;
};

/** One catalog entry (route or tour) prepared for both files. */
type Item = {
  name: string;
  url: string;
  locale: AppLocale;
  price: string;
  duration: string;
  summary: string;
  body: string;
  faqs: FaqPair[];
};

async function contentPageLocales(slug: string): Promise<readonly AppLocale[] | null> {
  try {
    const page = await apiFetch<ContentPage>(`/api/content-pages/${slug}/`);
    return translatedLocales(page, ["title", "body"]);
  } catch {
    return null;
  }
}

async function loadData(): Promise<LlmsData> {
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
  return { contact, vehicles, routes, tours, posts, contactLocales, termsLocales, bikesLocales };
}

/** English when translated, else Polish — same rule as sitemap.ts. */
function pickLocale(available: readonly AppLocale[]): AppLocale {
  return available.includes("en") ? "en" : "pl";
}

function canonicalUrl(path: string, available: readonly AppLocale[] = ["pl", "en", "de"]): string {
  return buildAlternates(path, pickLocale(available), available).canonical;
}

/** One-line plain text: no HTML/Markdown, no line breaks, no brackets that
 * would break a Markdown link label. */
function oneLine(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#`[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** CMS Markdown body made safe to embed in llms-full.txt: its headings sit
 * under the item's own "###", and site-relative links (written without a
 * locale, which would redirect) become absolute canonical URLs. */
function embedBody(markdown: string, locale: AppLocale): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/^(#{1,6})\s/gm, (_, hashes: string) => `${"#".repeat(Math.min(hashes.length + 2, 6))} `)
    .replace(/\]\(\/(?!pl\/|en\/|de\/)([^)]*)\)/g, (_, rest: string) => `](${siteUrl()}/${locale}${rest && !rest.startsWith("#") ? "/" : ""}${rest})`)
    .replace(/\]\(\/(pl|en|de)\/([^)]*)\)/g, `](${siteUrl()}/$1/$2)`)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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
function duration(value: string): string {
  return localizeDuration(oneLine(value), "en").replace(/^~\s*/, "about ");
}

function localized(obj: object, field: string, locale: AppLocale): string {
  const record = obj as Record<string, unknown>;
  const value = record[`${field}_${locale}`] || record[`${field}_pl`];
  return typeof value === "string" ? value : "";
}

function toItem(
  obj: FixedRoute | Tour,
  path: string,
  available: readonly AppLocale[],
  catalog: Catalog,
): Item {
  const locale = pickLocale(available);
  const fill = (text: string) => fillPriceTokens(text, locale, catalog, obj);
  const body = fill(localized(obj, "body", locale));
  const nameField = "name_pl" in obj ? "name" : "title";
  const summary = oneLine(fill(localized(obj, "seo_description", locale))) || ("summary_pl" in obj ? oneLine(localized(obj, "summary", locale)) : "");
  return {
    name: oneLine(localized(obj, nameField, locale)),
    url: canonicalUrl(path, available),
    locale,
    price: priceFrom(obj),
    duration: duration(obj.duration),
    summary,
    body,
    faqs: extractFaqPairs(body),
  };
}

function buildItems(data: LlmsData) {
  const catalog: Catalog = { routes: data.routes, tours: data.tours };
  const route = (r: FixedRoute, section: string) =>
    toItem(r, `/${section}/${r.slug}`, translatedLocales(r, ["h1", "body"]), catalog);
  return {
    airport: data.routes.filter((r) => r.category === "LOTNISKO").map((r) => route(r, "transfery-lotniskowe")),
    transfers: data.routes.filter((r) => r.category === "TRANSFER").map((r) => route(r, "transfery")),
    tours: data.tours.map((t) =>
      toItem(t, `/wycieczki/${t.slug}`, translatedLocales(t, ["title", "body"]), catalog),
    ),
  };
}

/** English FAQ for the short /llms.txt: page by page in catalog order, so
 * the main service (Balice -> city centre) comes first and every question
 * keeps the context of the page it was written for; duplicates ("Can I
 * cancel?" on several pages) dropped. /llms-full.txt carries every FAQ
 * inside each route's and trip's own section instead. */
function collectFaqs(items: Item[], limit: number): FaqPair[] {
  const seen = new Set<string>();
  const out: FaqPair[] = [];
  for (const pair of items.filter((item) => item.locale === "en").flatMap((item) => item.faqs)) {
    const key = pair.question.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(pair);
    if (out.length >= limit) break;
  }
  return out;
}

function itemLine(item: Item): string {
  const facts = [item.price, item.duration].filter(Boolean).join(", ");
  return `- [${item.name}](${item.url}): ${facts}.${item.summary ? ` ${item.summary}` : ""}`;
}

function itemSection(item: Item): string[] {
  const facts = [`Price: ${item.price} per vehicle`, item.duration && `Time: ${item.duration}`, `Book: ${item.url}`]
    .filter(Boolean)
    .join(". ");
  return [`### ${item.name}`, "", `${facts}.`, "", embedBody(item.body, item.locale) || item.summary, ""];
}

export async function buildLlmsText(variant: "short" | "full"): Promise<string> {
  const data = await loadData();
  const { airport, transfers, tours } = buildItems(data);
  const { contact, vehicles } = data;
  // Group pages ("From Kraków", "From Katowice", …): every route of one
  // starting city, both ways, on one page.
  const groupLines = (await getRouteGroups(data.routes)).filter(hasGroupPage).map(({ origin }) => {
    const available = translatedLocales(origin, ["h1", "body"]);
    const locale = pickLocale(available);
    const lead = oneLine(localized(origin, "lead", locale));
    return `- [${oneLine(localized(origin, "name", locale))}](${canonicalUrl(`/transfery-lotniskowe/${origin.slug}`, available)})${lead ? `: ${lead}` : ""}`;
  });
  const full = variant === "full";

  const maxSeats = Math.max(0, ...vehicles.map((vehicle) => vehicle.seats));
  const capacity = maxSeats > 0 ? `up to ${maxSeats} passengers` : "small groups";
  const vehicleNames = vehicles.map((vehicle) => oneLine(`${vehicle.name} ${vehicle.model}`)).join(", ");

  const lines: string[] = [
    "# transfer247.pl",
    "",
    `> Private airport transfers and day trips in Kraków, Poland, run directly by a local licensed driver (no middlemen, no taxi meter).${vehicleNames ? ` ${vehicleNames} for ${capacity} with large luggage.` : ""} Fixed price known before booking, no night or weekend surcharges, available 24/7. English spoken.`,
    "",
    full
      ? `This is the full version, with every route's and trip's description and FAQ. Short index: ${siteUrl()}/llms.txt`
      : `Full descriptions and the complete FAQ of every route and trip: ${siteUrl()}/llms-full.txt`,
    "",
    "## Contact",
    "",
  ];

  if (contact) {
    lines.push(
      `- Phone / WhatsApp: ${contact.phone_display} (https://wa.me/${contact.phone.replace(/\D/g, "")})`,
      `- E-mail: ${contact.email}`,
    );
  }
  lines.push(`- Online booking: ${canonicalUrl("/transfery-lotniskowe")}`);
  if (contact) {
    lines.push(
      `- Company: ${contact.legal_name}, NIP ${contact.nip}, ${contact.address_street}, ${contact.address_postal_code} ${contact.address_city}, Poland`,
    );
  }
  lines.push("- Licensed passenger carrier no. 5/2026, fully insured", "");

  const sections: [string, string | null, Item[]][] = [
    [
      "Airport transfers (Kraków Balice KRK and Katowice Pyrzowice KTW)",
      `Prices are per vehicle (the whole van, ${capacity}), VAT included. Pickup from the airport includes meet & greet with a name sign and flight tracking; transfers to the airport and from the airport are separate services with separate prices.`,
      airport,
    ],
    ["Other one-way transfers", null, transfers],
    ["Day trips from Kraków (driver waits on site)", null, tours],
  ];
  for (const [heading, intro, items] of sections) {
    if (items.length === 0) continue;
    lines.push(`## ${heading}`, "");
    if (intro) lines.push(intro, "");
    if (items === airport && groupLines.length > 0) {
      lines.push("Routes grouped by starting city (to and from the airports):", "", ...groupLines, "");
    }
    if (full) {
      for (const item of items) lines.push(...itemSection(item));
    } else {
      lines.push(...items.map(itemLine), "");
    }
  }

  lines.push("## Vehicle", "");
  for (const vehicle of vehicles) {
    const description = oneLine(vehicle.description_en || vehicle.description_pl);
    lines.push(`- ${oneLine(`${vehicle.name} ${vehicle.model}`)}, ${vehicle.seats} passenger seats.${description ? ` ${description}` : ""}`);
  }
  lines.push(`- Photos: ${canonicalUrl("/flota")}`, "");

  lines.push(
    "## Key facts",
    "",
    "- Private ride, never shared with other passengers. The same driver who answers the phone picks you up.",
    `- Child seats on request.${data.bikesLocales ? ` Bike transport: ${canonicalUrl("/przewoz-rowerow", data.bikesLocales)}` : ""}`,
    "- Payment: card in the car (Visa, Mastercard, contactless), BLIK, cash, or online. VAT invoice on request.",
    `- Service area: ${SERVED_PLACES.join(", ")} and the rest of Małopolska and Silesia; also long-distance transfers both ways between Kraków-Balice or Katowice-Pyrzowice airport and ${LONG_DISTANCE_PLACES.join(", ")}.`,
    "",
  );

  const faqs = full ? [] : collectFaqs([...airport, ...transfers, ...tours], SHORT_FAQ_LIMIT);
  if (faqs.length > 0) {
    lines.push("## Frequently asked questions", "");
    for (const faq of faqs) lines.push(`### ${faq.question}`, "", faq.answer, "");
  }

  const englishPosts = data.posts.filter((post) => translatedLocales(post, ["title", "body"]).includes("en"));
  if (englishPosts.length > 0) {
    lines.push("## Guides", "");
    for (const post of englishPosts) {
      const excerpt = full ? oneLine(post.excerpt_en) : "";
      lines.push(`- [${oneLine(post.title_en)}](${canonicalUrl(`/blog/${post.slug}`, ["pl", "en"])})${excerpt ? `: ${excerpt}` : ""}`);
    }
    lines.push("");
  }

  lines.push(
    "## Other languages",
    "",
    `- Polish: ${buildAlternates("", "pl").canonical}`,
    `- German: ${buildAlternates("", "de").canonical}`,
    "",
    "## Optional",
    "",
  );
  if (data.termsLocales) lines.push(`- [Terms of service](${canonicalUrl("/regulamin", data.termsLocales)})`);
  if (data.contactLocales) lines.push(`- [Contact](${canonicalUrl("/kontakt", data.contactLocales)})`);

  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export function llmsResponse(text: string): Response {
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
