"use client";
import { useEffect, useState } from "react"; import AuthShell from "../components/AuthShell"; import { API } from "../components/Portal";
export default function Register() {
  const [f, setF] = useState({ code: "", name: "", email: "", flat: "", password: "" }), [msg, setMsg] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { const c = new URLSearchParams(location.search).get("code"); if (c) setF(x => ({ ...x, code: c })); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const go = async () => { setBusy(true); setMsg(""); try { const r = await fetch(API + "/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }); const d = await r.json(); if (r.ok) setDone(true); else setMsg(d.error || "Something went wrong"); } catch { setMsg("Could not reach the server. Try again."); } setBusy(false); };
  return <AuthShell><div className="authcard"><h1>Resident registration</h1>
    {done ? <><p role="status">Thank you, {f.name}. Your society admin will approve your account. You can log in once they do.</p><a className="btn" href="/resident">Go to login</a></> : <>
      <p>Ask your society office for the society code.</p>
      <label>Society code<input value={f.code} onChange={set("code")} autoCapitalize="characters" /></label><label>Your name<input value={f.name} onChange={set("name")} autoComplete="name" /></label><label>Email<input type="email" value={f.email} onChange={set("email")} autoComplete="username" /></label>
      <label>Flat number (e.g. A-101)<input value={f.flat} onChange={set("flat")} /></label><label>Password (8 or more characters)<input type="password" value={f.password} onChange={set("password")} autoComplete="new-password" onKeyDown={e => e.key === "Enter" && go()} /></label>
      <button className="btn" disabled={busy} onClick={go}>{busy ? "Sending..." : "Register"}</button><p role="alert" className="err">{msg}</p><a href="/resident" className="muted">Already registered? Log in</a></>}</div></AuthShell>; }
