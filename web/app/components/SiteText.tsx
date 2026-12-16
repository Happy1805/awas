"use client";
import { useEffect, useState } from "react"; import { chime } from "./Voice";
const FIELDS: [string, string, boolean][] = [["heroEyebrow", "Small line above the headline", false], ["heroTitle", "Headline (first part)", false], ["heroAccent", "Headline (coloured part)", false], ["heroLead", "Text under the headline", true], ["featuresTitle", "Features: title", false], ["featuresSub", "Features: sentence", false],
  ["howTitle", "How it works: title", false], ["howSub", "How it works: sentence", false], ["rolesTitle", "Roles: title", false], ["rolesSub", "Roles: sentence", false], ["demoTitle", "Demo form: title", false], ["demoText", "Demo form: text", true], ["footerNote", "Footer note", false]];
export default function SiteText({ api }: { api: any }) {
  const [v, setV] = useState<Record<string, string>>({}), [msg, setMsg] = useState("");
  useEffect(() => { api("/content").then((r: any) => setV(r.data || {})); }, []);
  const save = async () => { const r = await api("/content", "PUT", { values: v }); if (r.ok) { chime(); setMsg("Saved. The home page shows the new text now. Clear a box and save to bring back the original text."); } else setMsg(r.data.error || "Could not save"); };
  return <div className="panel"><h2>Website text</h2><p>Change what visitors read on the home page.</p>
    {FIELDS.map(([k, l, big]) => <label key={k}>{l}{big ? <textarea rows={3} maxLength={400} value={v[k] || ""} onChange={e => setV({ ...v, [k]: e.target.value })} /> : <input maxLength={400} value={v[k] || ""} onChange={e => setV({ ...v, [k]: e.target.value })} />}</label>)}
    <button className="btn o" onClick={save}>Save website text</button><p role="status">{msg}</p></div>; }
