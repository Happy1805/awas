"use client";
import { useState } from "react"; import AuthShell from "../components/AuthShell"; import { API } from "../components/Portal";
export default function Forgot() {
  const [email, setEmail] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const send = async () => { setBusy(true); setErr(""); try { await fetch(API + "/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }); setDone(true); } catch { setErr("Could not reach the server. Check your internet and try again."); } setBusy(false); };
  return <AuthShell><div className="authcard"><h1>Forgot password</h1>
    {done ? <><p role="status">If that email is registered, we have sent a link to choose a new password. It works for 30 minutes. Check your spam folder too.</p><a className="btn" href="/login">Back to login</a></> : <>
      <p>Enter your email and we will send you a link.</p><label>Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} /></label>
      <button className="btn" disabled={busy || !email} onClick={send}>{busy ? "Sending..." : "Send reset link"}</button><p role="alert" className="err">{err}</p><a href="/login" className="muted">Back to login</a></>}</div></AuthShell>; }
