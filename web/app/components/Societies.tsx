"use client";
import { useState } from "react"; import { usePoll } from "./Portal";
const rs = (p: number) => "Rs " + ((p || 0) / 100).toLocaleString("en-IN");
const state = (t: any) => { if (t.suspended) return ["Suspended", ""]; const d = Math.ceil((new Date(t.planUntil).getTime() - Date.now()) / 864e5); return d < 0 ? ["Ended", ""] : d <= 7 ? [`Ends in ${d} days`, "PENDING"] : ["Active", "APPROVED"]; };
export default function Societies({ api }: { api: any }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState(""), [f, setF] = useState({ name: "", maintenance: "2500", price: "0", adminName: "", adminEmail: "", adminPassword: "" });
  const list = usePoll<any[]>(async () => { n; return (await api("/tenants")).data; }, 8000), rev = usePoll<any>(async () => { n; return (await api("/revenue")).data; }, 8000);
  const run = async (path: string, method: string, body: any, ok = "Saved") => { const r = await api(path, method, body); setMsg(r.ok ? ok : r.data.error); setN(x => x + 1); return r.ok; };
  const add = async () => { if (await run("/tenants", "POST", { ...f, maintenance: +f.maintenance, price: +f.price }, "Society created with a 30-day trial. Share the admin login with them.")) setF({ ...f, name: "", adminName: "", adminEmail: "", adminPassword: "" }); };
  const pay = (t: any) => { const m = +(prompt(`Months paid by ${t.name}?`, "1") || 0), a = +(prompt("Amount received (Rs)?", String(t.price / 100)) || -1); if (m > 0 && a >= 0) run(`/tenants/${t.id}/extend`, "POST", { months: m, amount: a }, "Payment recorded and plan extended"); };
  const resetAdmin = async (t: any) => { const a = t.admins?.[0]; if (!a || !confirm(`Reset password for ${a.name} (${a.email})?`)) return; const r = await api(`/admins/${a.id}/reset-password`, "POST"); setMsg(r.ok ? `New temporary password for ${a.email}: ${r.data.password} (shown once, share it privately)` : r.data.error); };
  const link = async (t: any) => { const m = +(prompt(`Bill ${t.name} for how many months?`, "1") || 0); if (!(m > 0)) return; const r = await api(`/tenants/${t.id}/payment-link`, "POST", { months: m });
    if (!r.ok) return setMsg(r.data.error); try { await navigator.clipboard.writeText(r.data.url); } catch {} setMsg(`Payment link ready${r.data.emailed ? " and emailed to the society admin" : ""}: ${r.data.url} (copied, send it on WhatsApp). The plan extends by itself after payment.`); };
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return <><div className="panel"><h2>Revenue</h2><div className="row"><span>This month: <b>{rs(rev?.month)}</b></span><span>All time: <b>{rs(rev?.total)}</b></span><span>Monthly recurring: <b>{rs(rev?.mrr)}</b></span><span>{rev?.active ?? 0} active, {rev?.ended ?? 0} ended</span></div></div>
    <div className="panel"><h2>Add a society</h2><input placeholder="Society name" value={f.name} onChange={set("name")} /><input placeholder="Maintenance the society charges residents (Rs/month)" inputMode="numeric" value={f.maintenance} onChange={set("maintenance")} />
      <input placeholder="What you charge this society (Rs/month)" inputMode="numeric" value={f.price} onChange={set("price")} /><input placeholder="Admin name" value={f.adminName} onChange={set("adminName")} /><input placeholder="Admin email" value={f.adminEmail} onChange={set("adminEmail")} /><input type="password" placeholder="Admin password (8+ characters)" value={f.adminPassword} onChange={set("adminPassword")} />
      <button className="btn o" onClick={add}>Create society</button><p role="status">{msg}</p></div>
    <div className="panel"><h2>Societies</h2>{list?.map(t => { const [label, c] = state(t); return <div key={t.id} className="row"><b>{t.name}</b><span>{t.people} people</span><span>{t.plan.toLowerCase()} {t.price ? `${rs(t.price)}/mo` : ""}</span><span className={"pill " + c}>{label}</span><small>until {new Date(t.planUntil).toLocaleDateString("en-IN")}</small>
      <button className="btn o" onClick={() => pay(t)}>Add payment</button>
      <button className="btn" onClick={() => link(t)}>Payment link</button>
      <button className="btn" onClick={() => run(`/tenants/${t.id}`, "PATCH", { suspended: !t.suspended })}>{t.suspended ? "Resume" : "Suspend"}</button>
      {t.admins?.[0] && <button className="btn" onClick={() => resetAdmin(t)}>Reset admin password</button>}
      <button className="btn" onClick={() => { const p = prompt("New monthly price (Rs)", String(t.price / 100)); if (p !== null && +p >= 0) run(`/tenants/${t.id}`, "PATCH", { price: +p }); }}>Set price</button></div>; })}</div></>; }
