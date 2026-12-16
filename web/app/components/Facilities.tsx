"use client";
import { useState } from "react"; import { usePoll } from "./Portal"; import { chime } from "./Voice";
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const hr = (h: number) => `${((h + 11) % 12) + 1}${h % 24 < 12 ? " AM" : " PM"}`;
export default function Facilities({ api, admin }: { api: any; admin?: boolean }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState(""), [fid, setFid] = useState(0), [date, setDate] = useState(today()), [f, setF] = useState({ name: "", openHour: "6", closeHour: "22", maxPerFlatPerDay: "2" });
  const facs = usePoll<any[]>(async () => { n; return (await api("/facilities")).data; }, 15000), cur = fid || facs?.[0]?.id || 0;
  const slots = usePoll<any[]>(async () => { n; return cur ? (await api(`/facilities/${cur}/slots?date=${date}`)).data : []; }, 5000);
  const mine = usePoll<any[]>(async () => { n; return (await api("/bookings")).data; }, 8000);
  const book = async (hour: number) => { const r = await api("/bookings", "POST", { facilityId: cur, date, hour }); setMsg(r.ok ? "Booked." : r.data.error); if (r.ok) chime(); setN(x => x + 1); };
  const add = async () => { const r = await api("/facilities", "POST", { name: f.name, openHour: +f.openHour, closeHour: +f.closeHour, maxPerFlatPerDay: +f.maxPerFlatPerDay }); setMsg(r.ok ? "Facility added" : r.data.error); if (r.ok) { setF({ ...f, name: "" }); setN(x => x + 1); } };
  return <div className="panel"><h2>Facilities</h2><p role="status">{msg}</p>
    {admin && <><input placeholder="Facility name (e.g. Clubhouse)" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /><div className="row"><label>Opens (0-23)<input inputMode="numeric" value={f.openHour} onChange={e => setF({ ...f, openHour: e.target.value })} /></label><label>Closes (1-24)<input inputMode="numeric" value={f.closeHour} onChange={e => setF({ ...f, closeHour: e.target.value })} /></label><label>Max slots per flat a day<input inputMode="numeric" value={f.maxPerFlatPerDay} onChange={e => setF({ ...f, maxPerFlatPerDay: e.target.value })} /></label></div><button className="btn o" onClick={add}>Add facility</button></>}
    {!facs?.length && <p>{admin ? "Add your first facility above." : "Your society has not added any facilities yet."}</p>}
    {!!facs?.length && <><div className="row"><select value={cur} onChange={e => setFid(+e.target.value)} style={{ padding: ".8rem", borderRadius: 12 }} aria-label="Facility">{facs.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <input type="date" min={today()} value={date} onChange={e => setDate(e.target.value)} aria-label="Date" style={{ width: "auto" }} />
      {admin && <button className="btn" onClick={async () => { if (confirm("Delete this facility and its bookings?")) { await api(`/facilities/${cur}`, "DELETE"); setFid(0); setN(x => x + 1); } }}>Delete facility</button>}</div>
      {!admin && <div className="slots">{slots?.map(s => <button key={s.hour} disabled={s.taken || s.past} className={"slot" + (s.mine ? " mine" : "")} onClick={() => book(s.hour)}>{hr(s.hour)}{s.mine ? " (yours)" : s.taken ? " (taken)" : ""}</button>)}</div>}</>}
    <h3>{admin ? "Upcoming bookings" : "Your bookings"}</h3>{!mine?.length && <p>No upcoming bookings.</p>}
    {mine?.map(b => <div key={b.id} className="row"><b>{b.facility.name}</b><span>{b.date}, {hr(b.hour)}</span>{admin && <span>{b.flat}</span>}<button className="btn" onClick={async () => { await api(`/bookings/${b.id}`, "DELETE"); setN(x => x + 1); }}>Cancel</button></div>)}</div>; }
