"use client";
import { useState } from "react"; import { usePoll } from "./Portal"; import { uploadPhoto } from "./Upload"; import { chime } from "./Voice";
export default function Parcels({ api, guard }: { api: any; guard?: boolean }) {
  const [f, setF] = useState({ flat: "", courier: "" }), [file, setFile] = useState<File | null>(null), [n, setN] = useState(0), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const list = usePoll<any[]>(async () => { n; return (await api("/parcels")).data; }, 5000);
  const add = async () => { setBusy(true); setMsg("");
    try { const photoKey = file ? await uploadPhoto(api, file) : undefined; const r = await api("/parcels", "POST", { ...f, photoKey });
      if (r.ok) { chime(); setMsg(`Parcel logged. ${f.flat} has been told.`); setF({ ...f, courier: "" }); setFile(null); setN(x => x + 1); } else setMsg(r.data.error); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  return <div className="panel"><h2>Parcels</h2>
    {guard && <><input placeholder="Flat (e.g. A-101)" value={f.flat} onChange={e => setF({ ...f, flat: e.target.value })} /><input placeholder="Courier (e.g. Amazon)" value={f.courier} onChange={e => setF({ ...f, courier: e.target.value })} />
      <input type="file" accept="image/*" capture="environment" aria-label="Parcel photo" onChange={e => setFile(e.target.files?.[0] ?? null)} /><button className="btn o" disabled={busy} onClick={add}>{busy ? "Saving..." : "Log parcel"}</button><p role="status">{msg}</p></>}
    {!list?.length && <p>No parcels.</p>}
    {list?.map(p => <div key={p.id} className="row">{p.photoUrl && <img src={p.photoUrl} alt="Parcel" width={56} height={56} style={{ objectFit: "cover", borderRadius: 10 }} />}<b>{p.courier}</b>{guard && <span>{p.flat}</span>}
      <span className={"pill " + (p.status === "RECEIVED" ? "PENDING" : "APPROVED")}>{p.status === "RECEIVED" ? "Waiting at gate" : "Collected"}</span>
      {guard && p.status === "RECEIVED" && <button className="btn" onClick={async () => { await api(`/parcels/${p.id}/collect`, "POST"); setN(x => x + 1); }}>Handed over</button>}</div>)}</div>; }
