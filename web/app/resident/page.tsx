"use client";
import { useRef } from "react"; import { FamilyPanel, VehiclesPanel } from "../components/Household"; import { GuestPasses } from "../components/Guests"; import Facilities from "../components/Facilities"; import Profile from "../components/Profile"; import Parcels from "../components/Parcels"; import NoticeBoard from "../components/Notices"; import { ResidentComplaints } from "../components/Complaints"; import Bills from "../components/Bills"; import Portal, { usePoll } from "../components/Portal"; import { chime, say } from "../components/Voice";
function Home({ api }: { api: any }) {
  const seen = useRef<Set<number>>(new Set()), first = useRef(true);
  const list = usePoll<any[]>(async () => { const d = (await api("/visitors")).data as any[];
    d.filter(v => v.status === "PENDING" && !seen.current.has(v.id) && !first.current).forEach(v => { chime(); say(`${v.name} is at the gate`); });
    d.forEach(v => seen.current.add(v.id)); first.current = false; return d; });
  const pending = list?.filter(v => v.status === "PENDING") ?? [];
  return <><div className="panel"><h2>At the gate</h2>{!pending.length && <p>Nobody is waiting. You will hear a chime when a visitor arrives.</p>}
    {pending.map(v => <div key={v.id} className="row"><b>{v.name}</b><button className="btn" onClick={() => api(`/visitors/${v.id}`, "PATCH", { approve: true })}>Approve</button><button className="btn o" onClick={() => api(`/visitors/${v.id}`, "PATCH", { approve: false })}>Reject</button></div>)}
    <h3>Earlier</h3>{list?.filter(v => v.status !== "PENDING").map(v => <div key={v.id} className="row">{v.name}<span className={"pill " + v.status}>{v.status.replace("_", " ").toLowerCase()}</span></div>)}</div><Profile api={api} /><GuestPasses api={api} /><VehiclesPanel api={api} /><FamilyPanel api={api} /><Parcels api={api} /><Facilities api={api} /><NoticeBoard api={api} /><ResidentComplaints api={api} /><Bills api={api} /></>; }
export default function Resident() { return <Portal role="RESIDENT">{api => <Home api={api} />}</Portal>; }
