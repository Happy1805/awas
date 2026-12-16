import type { MetadataRoute } from "next";
const WEB = (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, "");
export default function sitemap(): MetadataRoute.Sitemap { const now = new Date(); return [{ url: WEB, lastModified: now, changeFrequency: "weekly", priority: 1 }, { url: `${WEB}/login`, lastModified: now, changeFrequency: "yearly", priority: 0.5 }]; }
