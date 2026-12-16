"use client";
import { useState } from "react"; import { usePoll } from "./Portal";
export default function NoticeBoard({ api, canPost }: { api: any; canPost?: boolean }) {
  const [f, setF] = useState({ title: "", body: "" }), [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/notices")).data; }, 15000);
  const post = async () => { const r = await api("/notices", "POST", f); setMsg(r.ok ? "Notice posted. Residents are being notified." : r.data.error); if (r.ok) { setF({ title: "", body: "" }); setN(x => x + 1); } };
  const del = async (id: number) => { if (confirm("Delete this notice?")) { await api(`/notices/${id}`, "DELETE"); setN(x => x + 1); } };
  return <div className="panel"><h2>Notice board</h2>
    {canPost && <><input placeholder="Notice title" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /><textarea rows={3} placeholder="Write the notice" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /><button className="btn o" onClick={post}>Post to all residents</button><p role="status">{msg}</p></>}
    {!list?.length && <p>No notices yet.</p>}
    {list?.map(x => <div key={x.id} className="row"><div style={{ flex: 1 }}><b>{x.title}</b><div style={{ whiteSpace: "pre-wrap" }}>{x.body}</div><small>{new Date(x.createdAt).toLocaleDateString("en-IN")}</small></div>{canPost && <button className="btn" onClick={() => del(x.id)}>Delete</button>}</div>)}</div>; }
