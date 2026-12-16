"use client";
import { useState } from "react"; import { usePoll } from "./Portal";
export function FamilyPanel({ api }: { api: any }) {
  const [f, setF] = useState({ name: "", relation: "", phone: "" }), [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/family")).data; }, 15000);
  const add = async () => { const r = await api("/family", "POST", f); setMsg(r.ok ? "" : r.data.error); if (r.ok) { setF({ name: "", relation: "", phone: "" }); setN(x => x + 1); } };
  return <div className="panel"><h2>Family members</h2><input placeholder="Name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /><input placeholder="Relation (e.g. Spouse, Son)" value={f.relation} onChange={e => setF({ ...f, relation: e.target.value })} />
    <input placeholder="Mobile (optional)" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /><button className="btn o" onClick={add}>Add member</button><p role="alert" className="err">{msg}</p>
    {list?.map(m => <div key={m.id} className="row"><b>{m.name}</b><span>{m.relation}</span>{m.phone && <span>{m.phone}</span>}<button className="btn sm ghost" style={{ marginLeft: "auto" }} onClick={async () => { await api(`/family/${m.id}`, "DELETE"); setN(x => x + 1); }}>Remove</button></div>)}</div>; }
export function VehiclesPanel({ api }: { api: any }) {
  const [num, setNum] = useState(""), [type, setType] = useState("CAR"), [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/vehicles")).data; }, 15000);
  const add = async () => { const r = await api("/vehicles", "POST", { number: num, type }); setMsg(r.ok ? "" : r.data.error); if (r.ok) { setNum(""); setN(x => x + 1); } };
  return <div className="panel"><h2>My vehicles</h2><input placeholder="Vehicle number (e.g. MH12 AB 1234)" value={num} onChange={e => setNum(e.target.value)} /><select value={type} onChange={e => setType(e.target.value)} aria-label="Type"><option value="CAR">Car</option><option value="BIKE">Bike</option><option value="OTHER">Other</option></select>
    <button className="btn o" onClick={add}>Add vehicle</button><p role="alert" className="err">{msg}</p>
    {list?.map(v => <div key={v.id} className="row"><b style={{ letterSpacing: ".08em" }}>{v.number}</b><span>{v.type.toLowerCase()}</span><button className="btn sm ghost" style={{ marginLeft: "auto" }} onClick={async () => { await api(`/vehicles/${v.id}`, "DELETE"); setN(x => x + 1); }}>Remove</button></div>)}</div>; }
export function VehicleCheck({ api }: { api: any }) {
  const [num, setNum] = useState(""), [res, setRes] = useState<any>(null), [msg, setMsg] = useState("");
  const go = async () => { const r = await api(`/vehicles/lookup?number=${encodeURIComponent(num)}`); setMsg(r.ok ? "" : r.data.error); setRes(r.ok ? r.data : null); };
  return <div className="panel"><h2>Check a vehicle</h2><input placeholder="Vehicle number" value={num} onChange={e => setNum(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} /><button className="btn" onClick={go}>Check</button><p role="alert" className="err">{msg}</p>
    {res && <p role="status" style={{ fontWeight: 800, color: res.found ? "var(--green)" : "#8a6200" }}>{res.found ? `Resident vehicle: flat ${res.flat} (${res.type.toLowerCase()}). Allow.` : "Not registered. Treat as a visitor and log the entry."}</p>}</div>; }
