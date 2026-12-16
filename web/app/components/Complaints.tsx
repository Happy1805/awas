"use client";
import { useState } from "react"; import { usePoll } from "./Portal"; import { uploadPhoto } from "./Upload";
const label: Record<string, string> = { OPEN: "Open", IN_PROGRESS: "In progress", RESOLVED: "Resolved" };
const cls = (s: string) => (s === "RESOLVED" ? "APPROVED" : s === "OPEN" ? "PENDING" : "");
export function ResidentComplaints({ api }: { api: any }) {
  const [f, setF] = useState({ title: "", body: "" }), [file, setFile] = useState<File | null>(null), [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/complaints")).data; }, 6000);
  const send = async () => { try { const photoKey = file ? await uploadPhoto(api, file) : undefined; const r = await api("/complaints", "POST", { ...f, photoKey }); setMsg(r.ok ? "Complaint sent. We will update you here." : r.data.error); if (r.ok) { setF({ title: "", body: "" }); setFile(null); setN(x => x + 1); } } catch (e: any) { setMsg(e.message); } };
  return <div className="panel"><h2>Complaints</h2><input placeholder="What is the problem? (e.g. Lift not working)" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <textarea rows={3} placeholder="Describe it" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /><input type="file" accept="image/*" aria-label="Photo (optional)" onChange={e => setFile(e.target.files?.[0] ?? null)} /><button className="btn o" onClick={send}>Send complaint</button><p role="status">{msg}</p>
    {list?.map(c => <div key={c.id} className="row">{c.photoUrl && <img src={c.photoUrl} alt="Complaint photo" width={56} height={56} style={{ objectFit: "cover", borderRadius: 10 }} />}<b>{c.title}</b><span className={"pill " + cls(c.status)}>{label[c.status]}</span>{c.note && <small style={{ flexBasis: "100%" }}>Reply: {c.note}</small>}</div>)}</div>; }
export function ManageComplaints({ api, canAssign }: { api: any; canAssign?: boolean }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/complaints")).data; }, 5000);
  const staff = usePoll<any[]>(async () => canAssign ? ((await api("/users")).data as any[]).filter(u => u.role === "FACILITY") : [], 30000);
  const upd = async (id: number, body: any) => { const r = await api(`/complaints/${id}`, "PATCH", body); setMsg(r.ok ? "" : r.data.error); setN(x => x + 1); };
  return <div className="panel"><h2>Complaints</h2><p role="status">{msg}</p>{!list?.length && <p>No complaints. Good news.</p>}
    {list?.map(c => <div key={c.id} className="row"><b>{c.flat}</b> {c.title}<span className={"pill " + cls(c.status)}>{label[c.status]}</span>{c.photoUrl && <a href={c.photoUrl} target="_blank" rel="noreferrer">View photo</a>}<small style={{ flexBasis: "100%" }}>{c.body}</small>
      {c.status === "OPEN" && <button className="btn" onClick={() => upd(c.id, { status: "IN_PROGRESS" })}>Start work</button>}
      {c.status !== "RESOLVED" && <button className="btn o" onClick={() => upd(c.id, { status: "RESOLVED", note: prompt("Note for the resident (optional)") || undefined })}>Mark resolved</button>}
      {canAssign && <select value={c.assignedTo ?? ""} onChange={e => upd(c.id, { assignedTo: e.target.value ? +e.target.value : null })} aria-label="Assign to"><option value="">Unassigned</option>{staff?.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}</div>)}</div>; }
