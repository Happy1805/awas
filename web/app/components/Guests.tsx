"use client";
import { useState } from "react"; import { usePoll } from "./Portal";
export function GuestPasses({ api }: { api: any }) {
  const [name, setName] = useState(""), [hours, setHours] = useState(24), [n, setN] = useState(0), [msg, setMsg] = useState("");
  const list = usePoll<any[]>(async () => { n; return (await api("/guests")).data; }, 8000);
  const add = async () => { const r = await api("/guests", "POST", { name, hours }); setMsg(r.ok ? "Code ready. Share it with your guest." : r.data.error); if (r.ok) { setName(""); setN(x => x + 1); } };
  const st = (g: any) => (g.usedAt ? ["Used", "APPROVED"] : new Date(g.validUntil) < new Date() ? ["Expired", ""] : ["Valid", "PENDING"]);
  return <div className="panel"><h2>Guest codes</h2><p>Give your guest a code. The guard checks it at the gate, so you do not need to approve.</p>
    <input placeholder="Guest name" value={name} onChange={e => setName(e.target.value)} /><select value={hours} onChange={e => setHours(+e.target.value)} style={{ padding: ".8rem", borderRadius: 12 }} aria-label="Valid for"><option value={6}>Valid 6 hours</option><option value={24}>Valid 1 day</option><option value={72}>Valid 3 days</option></select>
    <button className="btn o" onClick={add}>Create code</button><p role="status">{msg}</p>
    {list?.map(g => { const [l, c] = st(g); return <div key={g.id} className="row"><b style={{ fontSize: "1.5rem", letterSpacing: ".15em" }}>{g.code}</b><span>{g.name}</span><span className={"pill " + c}>{l}</span>
      {l === "Valid" && <button className="btn" onClick={async () => { await api(`/guests/${g.id}`, "DELETE"); setN(x => x + 1); }}>Cancel</button>}</div>; })}</div>; }
export function VerifyCode({ api }: { api: any }) {
  const [code, setCode] = useState(""), [msg, setMsg] = useState(""), [ok, setOk] = useState(false);
  const go = async () => { const r = await api("/guests/verify", "POST", { code }); setOk(r.ok); setMsg(r.ok ? `${r.data.name} for ${r.data.flat}: allow entry` : r.data.error); if (r.ok) setCode(""); };
  return <div className="panel"><h2>Guest code</h2><input inputMode="numeric" maxLength={6} placeholder="6-digit code from the guest" value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} /><button className="btn" onClick={go}>Verify code</button><p role="status" style={{ fontWeight: 800, color: ok ? "var(--green)" : "#b32d00" }}>{msg}</p></div>; }
