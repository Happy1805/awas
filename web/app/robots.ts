import type { MetadataRoute } from "next";
const WEB = (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, "");
export default function robots(): MetadataRoute.Robots { return { rules: [{ userAgent: "*", allow: ["/", "/login"], disallow: ["/admin", "/society", "/resident", "/guard", "/accounts", "/facility", "/forgot", "/reset", "/register"] }], sitemap: `${WEB}/sitemap.xml` }; }
