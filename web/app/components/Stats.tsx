"use client";
import { usePoll } from "./Portal";
const rs = (p: number) => "Rs " + ((p || 0) / 100).toLocaleString("en-IN");
export default function Stats({ api }: { api: any }) {
  const d = usePoll<any>(async () => (await api("/dashboard")).data, 10000);
  const cards: [string, any, string][] = d ? [["Residents", d.residents, "var(--blue)"], ["Visitors today", d.visitorsToday, "var(--orange)"], ["Waiting at gate", d.pendingVisitors, "var(--sun)"], ["Open complaints", d.openComplaints, "#d33"], ["Parcels waiting", d.parcelsWaiting, "var(--green)"], ["Bookings today", d.bookingsToday, "var(--navy)"]] : [];
  const total = (d?.paid.amount ?? 0) + (d?.pending.amount ?? 0), pct = total ? Math.round((d.paid.amount / total) * 100) : 0;
  return <div className="panel" style={{ gridColumn: "1 / -1" }}><h2>Today at a glance</h2>
    <div className="stats">{cards.map(([l, v, c]) => <div key={l} className="stat" style={{ ["--c" as any]: c }}><b>{v}</b><span>{l}</span></div>)}</div>
    {d && <><div className="row"><b>Maintenance for {d.month}</b><span>{rs(d.paid.amount)} collected of {rs(total)}</span><span className="pill">{d.paid.count} paid, {d.pending.count} due</span></div>
      <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: pct + "%" }} /></div></>}</div>; }
