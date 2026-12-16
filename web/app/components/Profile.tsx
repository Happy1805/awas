"use client";
import { useEffect, useState } from "react";
export default function Profile({ api }: { api: any }) {
  const [f, setF] = useState({ name: "", phone: "", whatsapp: false }), [info, setInfo] = useState<any>(null), [msg, setMsg] = useState("");
  useEffect(() => { api("/me").then((r: any) => { if (r.ok) { setInfo(r.data); setF({ name: r.data.name, phone: r.data.phone || "", whatsapp: !!r.data.whatsapp }); } }); }, []);
  const save = async () => { const r = await api("/me", "PATCH", f); setMsg(r.ok ? "Saved" : r.data.error); };
  return <div className="panel"><h2>My profile</h2>{info && <p>{info.email}{info.flat ? `, flat ${info.flat}` : ""}</p>}
    <label>Name<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label><label>Mobile number<input inputMode="tel" placeholder="10 digits" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>
    <label style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.checked })} />Also send me alerts on WhatsApp</label>
    <button className="btn o" onClick={save}>Save</button><p role="status">{msg}</p></div>; }
