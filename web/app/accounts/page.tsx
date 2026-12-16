"use client";
import { useState } from "react"; import { downloadPdf } from "../components/download"; import Reports from "../components/Reports"; import Portal, { usePoll } from "../components/Portal";
const rupee = (p: number) => "Rs " + ((p || 0) / 100).toLocaleString("en-IN");
function Desk({ api }: { api: any }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)), [msg, setMsg] = useState("");
  const sum = usePoll<any>(async () => (await api("/bills/summary")).data, 5000), bills = usePoll<any[]>(async () => (await api("/bills")).data, 5000);
  const gen = async () => { const r = await api("/bills/generate", "POST", { month }); setMsg(r.ok ? `${r.data.created} new bills created` : r.data.error); };
  return <><div className="panel"><h2>Collection</h2><div className="row"><span>Collected: <b>{rupee(sum?.PAID?.amount)}</b> ({sum?.PAID?.count ?? 0} flats)</span><span>Pending: <b>{rupee(sum?.PENDING?.amount)}</b> ({sum?.PENDING?.count ?? 0} flats)</span></div>
    <input value={month} onChange={e => setMonth(e.target.value)} aria-label="Month (YYYY-MM)" /><button className="btn" onClick={gen}>Create bills for this month</button><p role="status">{msg}</p></div>
    <Reports api={api} visitors={false} /><div className="panel"><h2>All bills</h2>{bills?.map(b => <div key={b.id} className="row"><b>{b.flat}</b> {b.month} {rupee(b.amount)}<span className={"pill " + (b.status === "PAID" ? "APPROVED" : "PENDING")}>{b.status === "PAID" ? "Paid" : "Due"}</span>{b.status === "PAID" && <button className="btn sm ghost" onClick={async () => setMsg(await downloadPdf(api, `/bills/${b.id}/receipt`, `receipt-${b.flat}-${b.month}.pdf`))}>Receipt</button>}</div>)}</div></>; }
export default function Accounts() { return <Portal role="ACCOUNTANT">{api => <Desk api={api} />}</Portal>; }
