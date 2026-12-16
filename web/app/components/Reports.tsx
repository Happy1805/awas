"use client";
import { useState } from "react";
const esc = (v: any) => { v = String(v ?? ""); v = /^[=+\-@]/.test(v) ? "'" + v : v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const save = (name: string, rows: any[][]) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(esc).join(",")).join("\n")], { type: "text/csv" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
const ist = (d: string) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
const day = (o = 0) => new Date(Date.now() + 19800000 - o * 864e5).toISOString().slice(0, 10);
export default function Reports({ api, visitors = true }: { api: any; visitors?: boolean }) {
  const [from, setFrom] = useState(day(7)), [to, setTo] = useState(day()), [flat, setFlat] = useState(""), [month, setMonth] = useState(day().slice(0, 7)), [msg, setMsg] = useState(""), [vrows, setV] = useState<any[]>([]), [brows, setB] = useState<any[]>([]);
  const loadV = async () => { const r = await api(`/reports/visitors?from=${from}&to=${to}&flat=${encodeURIComponent(flat)}`); setMsg(r.ok ? `${r.data.length} visitors` : r.data.error); setV(r.ok ? r.data : []); };
  const loadB = async () => { const r = await api(`/reports/bills?month=${month}`); setMsg(r.ok ? `${r.data.length} bills` : r.data.error); setB(r.ok ? r.data : []); };
  return <div className="panel" style={{ gridColumn: "1 / -1" }}><h2>Reports</h2><p role="status">{msg}</p>
    {visitors && <><h3>Visitor log</h3><div className="row"><label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label><label>Flat (optional)<input value={flat} onChange={e => setFlat(e.target.value)} /></label><button className="btn" onClick={loadV}>Show</button>
      {!!vrows.length && <button className="btn o" onClick={() => save(`visitors-${from}-to-${to}.csv`, [["Date and time", "Visitor", "Flat", "Status"], ...vrows.map(v => [ist(v.createdAt), v.name, v.flat, v.status])])}>Download CSV</button>}</div>
      {vrows.slice(0, 50).map(v => <div key={v.id} className="row"><span>{ist(v.createdAt)}</span><b>{v.name}</b><span>{v.flat}</span><span className="pill">{v.status.replace("_", " ").toLowerCase()}</span></div>)}{vrows.length > 50 && <p>Showing 50 of {vrows.length}. Download the CSV for all.</p>}</>}
    <h3>Maintenance bills</h3><div className="row"><label>Month<input value={month} onChange={e => setMonth(e.target.value)} placeholder="2026-12" /></label><button className="btn" onClick={loadB}>Show</button>
      {!!brows.length && <button className="btn o" onClick={() => save(`bills-${month}.csv`, [["Flat", "Month", "Amount (Rs)", "Status", "Paid on", "Payment ID"], ...brows.map(b => [b.flat, b.month, (b.amount / 100).toFixed(2), b.status, b.paidAt ? ist(b.paidAt) : "", b.paymentId ?? ""])])}>Download CSV</button>}</div>
    {brows.slice(0, 50).map(b => <div key={b.id} className="row"><b>{b.flat}</b><span>Rs {(b.amount / 100).toLocaleString("en-IN")}</span><span className={"pill " + (b.status === "PAID" ? "APPROVED" : "PENDING")}>{b.status === "PAID" ? "Paid" : "Due"}</span></div>)}</div>; }
