"use client";
import { useEffect, useState } from "react"; import Portal from "../components/Portal"; import { chime } from "../components/Voice"; import Societies from "../components/Societies"; import Leads from "../components/Leads"; import SiteText from "../components/SiteText";
const F = ["title", "description", "keywords", "ogImage", "canonical", "robots", "jsonLd"] as const;
function Console({ api }: { api: any }) {
  const [pg, setPg] = useState("home"), [seo, setSeo] = useState<any>(null), [msg, setMsg] = useState("");
  useEffect(() => { setSeo(null); setMsg(""); api(`/seo/${pg}`).then((r: any) => setSeo(r.data || {})); }, [pg]);
  const save = async () => { const r = await api(`/seo/${pg}`, "PUT", { robots: "index,follow", canonical: "", ogImage: "", keywords: "", jsonLd: "{}", ...seo }); if (r.ok) { chime(); setMsg("SEO saved. Reload the page to see it."); } else setMsg("Check the fields: title max 70, description max 320, JSON-LD must be valid JSON."); };
  const t = (seo?.title || "").length, d = (seo?.description || "").length;
  return <><div className="panel"><h2>Page SEO</h2><select value={pg} onChange={e => setPg(e.target.value)} aria-label="Page"><option value="home">Home page</option><option value="login">Login page</option></select>
    {F.map(k => <label key={k}>{k}{["description", "jsonLd", "keywords"].includes(k) ? <textarea rows={k === "jsonLd" ? 6 : 3} value={seo?.[k] || ""} onChange={e => setSeo({ ...seo, [k]: e.target.value })} /> : <input value={seo?.[k] || ""} onChange={e => setSeo({ ...seo, [k]: e.target.value })} />}
      {k === "title" && <div className={"count" + (t > 60 ? " bad" : "")}>{t}/60 recommended</div>}{k === "description" && <div className={"count" + (d > 160 ? " bad" : "")}>{d}/160 recommended</div>}</label>)}
    <button className="btn o" onClick={save}>Save SEO</button><p role="status">{msg}</p></div><SiteText api={api} /><Leads api={api} /><Societies api={api} /></>; }
export default function Admin() { return <Portal role="SUPER_ADMIN">{api => <Console api={api} />}</Portal>; }
