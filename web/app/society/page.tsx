"use client";
import { useState } from "react"; import JoinCode from "../components/JoinCode"; import Reports from "../components/Reports"; import Stats from "../components/Stats"; import ImportResidents from "../components/ImportResidents"; import Facilities from "../components/Facilities"; import NoticeBoard from "../components/Notices"; import { ManageComplaints } from "../components/Complaints"; import Portal, { usePoll } from "../components/Portal";
const roles = ["RESIDENT", "GUARD", "ACCOUNTANT", "FACILITY"];
function Console({ api }: { api: any }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState(""), [fee, setFee] = useState(""), [f, setF] = useState({ name: "", email: "", password: "", role: "RESIDENT", flat: "" });
  const t = usePoll<any>(async () => (await api("/tenant")).data, 10000), users = usePoll<any[]>(async () => { n; return (await api("/users")).data; }, 6000);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const add = async () => { const r = await api("/users", "POST", f); setMsg(r.ok ? `${f.name} added` : r.data.error); if (r.ok) { setN(x => x + 1); setF({ ...f, name: "", email: "", password: "", flat: "" }); } };
  const del = async (u: any) => { if (!confirm(`Remove ${u.name}? They will lose access.`)) return; const r = await api(`/users/${u.id}`, "DELETE"); setMsg(r.ok ? "Removed" : r.data.error); setN(x => x + 1); };
  const reset = async (u: any) => { if (!confirm(`Reset password for ${u.name}? They must choose a new one at next login.`)) return; const r = await api(`/users/${u.id}/reset-password`, "POST"); setMsg(r.ok ? `New temporary password for ${u.name}: ${r.data.password} (shown once, share it privately)` : r.data.error); };
  const saveFee = async () => { const r = await api("/tenant/fee", "PATCH", { maintenance: +fee }); setMsg(r.ok ? "Fee saved. It applies to bills created from now on." : r.data.error); };
  return <><Stats api={api} /><JoinCode api={api} /><div className="panel"><h2>{t?.name ?? "Your society"}</h2><p>Monthly maintenance: <b>Rs {((t?.maintenance ?? 0) / 100).toLocaleString("en-IN")}</b></p>
    <input inputMode="numeric" placeholder="New monthly fee (Rs)" value={fee} onChange={e => setFee(e.target.value)} /><button className="btn" onClick={saveFee}>Save fee</button><p role="status">{msg}</p></div>
    <div className="panel"><h2>Add a person</h2><select value={f.role} onChange={set("role")} style={{ padding: ".8rem", borderRadius: 12 }}>{roles.map(r => <option key={r}>{r}</option>)}</select>
      <input placeholder="Full name" value={f.name} onChange={set("name")} /><input placeholder="Email" value={f.email} onChange={set("email")} />
      {f.role === "RESIDENT" && <input placeholder="Flat (e.g. A-101)" value={f.flat} onChange={set("flat")} />}<input type="password" placeholder="Password (8+ characters)" value={f.password} onChange={set("password")} />
      <button className="btn o" onClick={add}>Add person</button></div>
    <Reports api={api} /><ImportResidents api={api} onDone={() => setN(x => x + 1)} /><div className="panel"><h2>People</h2>{users?.map(u => <div key={u.id} className="row"><b>{u.name}</b><span>{u.email}</span><span className="pill">{u.role.toLowerCase()}{u.flat ? ` ${u.flat}` : ""}</span>{u.approved === false && <><span className="pill PENDING">waiting for approval</span><button className="btn o" onClick={async () => { await api(`/users/${u.id}/approve`, "POST"); setN(x => x + 1); }}>Approve</button></>}
      {!["ADMIN", "SUPER_ADMIN"].includes(u.role) && <><button className="btn" onClick={() => reset(u)}>Reset password</button><button className="btn" onClick={() => del(u)}>Remove</button></>}</div>)}</div><Facilities api={api} admin /><NoticeBoard api={api} canPost /><ManageComplaints api={api} canAssign /></>; }
export default function Society() { return <Portal role="ADMIN">{api => <Console api={api} />}</Portal>; }
