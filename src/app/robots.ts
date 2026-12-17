import type { MetadataRoute } from "next";

/** Search and AI crawlers welcomed by name. A bot follows only the group
 * that names it and ignores "*", so each group repeats the same rules. */
const NAMED_BOTS = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Bingbot",
];
const RULES = { allow: "/", disallow: ["/api/", "/pay/"] };

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    rules: [
      { userAgent: NAMED_BOTS, ...RULES },
      { userAgent: "*", ...RULES },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
