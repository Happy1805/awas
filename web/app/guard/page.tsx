"use client";
import { useState } from "react"; import { VehicleCheck } from "../components/Household"; import { VerifyCode } from "../components/Guests"; import Parcels from "../components/Parcels"; import Portal, { usePoll } from "../components/Portal";
const tag: Record<string, string> = { PENDING: "Waiting for approval", APPROVED: "Approved. Let them in", REJECTED: "Rejected. Do not allow", CHECKED_OUT: "Left" };
function Gate({ api }: { api: any }) {
  const [flat, setFlat] = useState(""), [name, setName] = useState(""), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => (await api("/visitors")).data);
  const add = async () => { const r = await api("/visitors", "POST", { flat, name }); setMsg(r.ok ? `Request sent to ${flat}` : r.data.error); if (r.ok) setName(""); };
  return <><div className="panel"><h2>New visitor</h2><input placeholder="Flat (e.g. A-101)" value={flat} onChange={e => setFlat(e.target.value)} /><input placeholder="Visitor name" value={name} onChange={e => setName(e.target.value)} /><button className="btn o" onClick={add}>Ask resident</button><p role="status">{msg}</p></div>
    <div className="panel"><h2>Gate activity</h2>{!list?.length && <p>No visitors yet. New entries appear here.</p>}
      {list?.map(v => <div key={v.id} className="row"><b>{v.name}</b> to {v.flat}<span className={"pill " + v.status}>{tag[v.status] ?? v.status}</span>
        {v.status === "APPROVED" && <button className="btn" onClick={() => api(`/visitors/${v.id}/checkout`, "POST")}>Check out</button>}</div>)}</div></>; }
export default function Guard() { return <Portal role="GUARD">{api => <><Gate api={api} /><VerifyCode api={api} /><VehicleCheck api={api} /><Parcels api={api} guard /></>}</Portal>; }
