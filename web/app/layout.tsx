import "./globals.css"; import type { Metadata } from "next";
const API = process.env.API_INTERNAL || "http://localhost:4000";
export async function generateMetadata(): Promise<Metadata> {
  try { const s = await (await fetch(`${API}/seo/home`, { cache: "no-store" })).json();
    return { metadataBase: new URL(process.env.WEB_URL || "http://localhost:3000"), title: s.title, description: s.description, keywords: s.keywords, robots: s.robots, alternates: s.canonical ? { canonical: s.canonical } : undefined, openGraph: { title: s.title, description: s.description, images: s.ogImage ? [s.ogImage] : [] } };
  } catch { return { title: "AwasConnect" }; } }
export default async function Root({ children }: { children: React.ReactNode }) {
  let ld = ""; try { ld = (await (await fetch(`${API}/seo/home`, { cache: "no-store" })).json()).jsonLd; } catch {}
  return <html lang="en"><body>{ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}{children}</body></html>; }
