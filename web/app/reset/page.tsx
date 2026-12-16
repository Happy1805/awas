"use client";
import { useEffect, useState } from "react"; import AuthShell from "../components/AuthShell"; import { API } from "../components/Portal";
export default function Reset() {
  const [token, setToken] = useState(""), [a, setA] = useState(""), [b, setB] = useState(""), [msg, setMsg] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(location.search).get("token") || ""); }, []);
  const go = async () => { if (a !== b) return setMsg("The two passwords do not match"); setBusy(true); setMsg("");
    try { const r = await fetch(API + "/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: a }) }); const d = await r.json(); if (r.ok) setDone(true); else setMsg(d.error || "Something went wrong"); } catch { setMsg("Could not reach the server. Try again."); } setBusy(false); };
  return <AuthShell><div className="authcard"><h1>Choose a new password</h1>
    {done ? <><p role="status">Your password is changed. You can log in now.</p><a className="btn" href="/login">Go to login</a></> : !token ? <><p className="err">This link is not complete. Open the link from your email again, or ask for a new one.</p><a className="btn" href="/forgot">Get a new link</a></> : <>
      <label>New password (8 or more characters)<input type="password" autoComplete="new-password" value={a} onChange={e => setA(e.target.value)} /></label><label>Repeat new password<input type="password" autoComplete="new-password" value={b} onChange={e => setB(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} /></label>
      <button className="btn" disabled={busy} onClick={go}>{busy ? "Saving..." : "Save password"}</button><p role="alert" className="err">{msg}</p></>}</div></AuthShell>; }
