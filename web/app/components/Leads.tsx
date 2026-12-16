"use client";
import { useState } from "react"; import { usePoll } from "./Portal";
export default function Leads({ api }: { api: any }) {
  const [n, setN] = useState(0), list = usePoll<any[]>(async () => { n; return (await api("/leads")).data; }, 10000);
  return <div className="panel"><h2>Demo requests</h2>{!list?.length && <p>No requests yet. They appear here when someone fills the form on your website.</p>}
    {list?.map(l => <div key={l.id} className="row"><b>{l.society}</b><span>{l.name}, {l.city}{l.flats ? `, ${l.flats} flats` : ""}</span><a href={`tel:+91${l.phone}`}>{l.phone}</a>
      <span className={"pill " + (l.status === "NEW" ? "PENDING" : "APPROVED")}>{l.status === "NEW" ? "New" : "Contacted"}</span>
      <button className="btn" onClick={async () => { await api(`/leads/${l.id}`, "PATCH", { status: l.status === "NEW" ? "CONTACTED" : "NEW" }); setN(x => x + 1); }}>{l.status === "NEW" ? "Mark contacted" : "Undo"}</button></div>)}</div>; }
