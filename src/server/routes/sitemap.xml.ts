import { setHeader } from "h3";

const BASE_URL = "https://1chance.fun";

const PUBLIC_ROUTES = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/blog", priority: "0.8", changefreq: "weekly" },
  { path: "/blog/what-is-1chance", priority: "0.6", changefreq: "monthly" },
  { path: "/blog/how-random-chat-works", priority: "0.6", changefreq: "monthly" },
  { path: "/blog/online-safety-tips", priority: "0.6", changefreq: "monthly" },
  { path: "/blog/making-friends-online", priority: "0.6", changefreq: "monthly" },
  { path: "/blog/why-random-chat", priority: "0.6", changefreq: "monthly" },
  { path: "/terms", priority: "0.3", changefreq: "yearly" },
  { path: "/privacy", priority: "0.3", changefreq: "yearly" },
  { path: "/safety", priority: "0.5", changefreq: "monthly" },
  { path: "/support", priority: "0.4", changefreq: "monthly" },
];

export default async function sitemap(event: any) {
  setHeader(event, "Content-Type", "application/xml");
  setHeader(event, "Cache-Control", "public, max-age=86400");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PUBLIC_ROUTES.map(
  (route) => `  <url>
    <loc>${BASE_URL}${route.path}</loc>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
).join("\n")}
</urlset>`;

  return xml;
}
