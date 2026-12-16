import HomeClient from "./components/HomeClient"; import { CONTENT } from "./components/defaults";
export const dynamic = "force-dynamic"; // text edited by the Super Admin shows at once
const API = process.env.API_INTERNAL || "http://localhost:4000";
export default async function Page() { let c: Record<string, string> = {}; try { c = await (await fetch(`${API}/content`, { cache: "no-store" })).json(); } catch {} return <HomeClient c={{ ...CONTENT, ...c }} />; }
