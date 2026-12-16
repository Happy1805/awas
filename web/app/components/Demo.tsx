"use client";
import { useState } from "react"; import { API } from "./Portal"; import { chime } from "./Voice";
export default function Demo() {
  const [f, setF] = useState({ name: "", society: "", city: "", phone: "", flats: "", website: "" }), [msg, setMsg] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const send = async () => { setBusy(true); setMsg("");
    try { const r = await fetch(API + "/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, flats: f.flats ? +f.flats : undefined }) }); const d = await r.json();
      if (r.ok) { chime(); setDone(true); } else setMsg(d.error || "Something went wrong. Please try again."); } catch { setMsg("Could not reach the server. Check your internet and try again."); } setBusy(false); };
  return <section id="demo" className="panel"><h2>See AwasConnect in your society</h2>
    {done ? <p role="status">Thank you, {f.name}. We will call you on {f.phone} to set up a demo.</p> : <>
      <p>Tell us a little about your society and we will call you to arrange a demo.</p>
      <input placeholder="Your name" value={f.name} onChange={set("name")} autoComplete="name" /><input placeholder="Society name" value={f.society} onChange={set("society")} /><input placeholder="City" value={f.city} onChange={set("city")} />
      <input placeholder="Mobile number (10 digits)" inputMode="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" /><input placeholder="Number of flats (optional)" inputMode="numeric" value={f.flats} onChange={set("flats")} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} style={{ position: "absolute", left: "-9999px" }} />
      <button className="btn o" disabled={busy} onClick={send}>{busy ? "Sending..." : "Request a demo"}</button><p role="alert">{msg}</p></>}</section>; }
