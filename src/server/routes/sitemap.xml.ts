const BASE_URL = "https://1chance.fun";

const PUBLIC_ROUTES = [
  { path: "/", priority: 1.0, changefreq: "daily" },
  { path: "/blog", priority: 0.8, changefreq: "daily" },
  { path: "/blog/why-we-built-1chance-around-one-match-at-a-time", priority: 0.6, changefreq: "monthly", lastmod: "2026-08-03" },
  { path: "/blog/staying-safe-while-meeting-strangers-online", priority: 0.6, changefreq: "monthly", lastmod: "2026-07-29" },
  { path: "/blog/why-talking-to-a-stranger-beats-swiping-through-profiles", priority: 0.6, changefreq: "monthly", lastmod: "2026-07-22" },
  { path: "/blog/the-conversations-happening-on-1chance-right-now", priority: 0.6, changefreq: "monthly", lastmod: "2026-07-15" },
  { path: "/blog/building-1chance-whats-next-on-our-roadmap", priority: 0.6, changefreq: "monthly", lastmod: "2026-07-08" },
  { path: "/terms", priority: 0.5, changefreq: "monthly" },
  { path: "/privacy", priority: 0.5, changefreq: "monthly" },
  { path: "/safety", priority: 0.5, changefreq: "monthly" },
  { path: "/support", priority: 0.5, changefreq: "monthly" },
];

export default async function (_request: Request) {
  const today = new Date().toISOString().split("T")[0];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PUBLIC_ROUTES.map(
  (route) => `  <url>
    <loc>${BASE_URL}${route.path}</loc>
    <lastmod>${route.lastmod || today}</lastmod>
    <changefreq>${route.changefreq || "weekly"}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
).join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
