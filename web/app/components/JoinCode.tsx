"use client";
import { useState } from "react"; import { usePoll } from "./Portal"; import { uploadPhoto } from "./Upload";
export default function JoinCode({ api }: { api: any }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState("");
  const t = usePoll<any>(async () => { n; return (await api("/tenant")).data; }, 20000);
  const set = async (enable: boolean) => { const r = await api("/tenant/join-code", "POST", { enable }); setMsg(r.ok ? "" : r.data.error); setN(x => x + 1); };
  const link = t?.joinCode ? `${typeof location !== "undefined" ? location.origin : ""}/register?code=${t.joinCode}` : "";
  const logo = async (e: any) => { const f = e.target.files?.[0]; if (!f) return; try { const k = await uploadPhoto(api, f); const r = await api("/tenant/logo", "PATCH", { photoKey: k }); setMsg(r.ok ? "Society logo saved. It shows on receipts." : r.data.error); setN(x => x + 1); } catch (x: any) { setMsg(x.message); } };
  return <div className="panel"><h2>Resident sign-up</h2>
    {t?.joinCode ? <><p>Society code: <b style={{ fontSize: "1.6rem", letterSpacing: ".15em" }}>{t.joinCode}</b></p><p>Residents can register themselves at <b>{link}</b>. You approve each one in People below.</p>
      <div className="row"><button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(link); setMsg("Link copied"); } catch { setMsg(link); } }}>Copy link</button><button className="btn ghost" onClick={() => set(true)}>New code</button><button className="btn ghost" onClick={() => set(false)}>Turn off</button></div></>
      : <><p>Self-registration is off. Turn it on to let residents sign up with a society code.</p><button className="btn o" onClick={() => set(true)}>Turn on</button></>}
    <h3>Society logo for receipts</h3><p>{t?.logoKey ? "A logo is set." : "No logo yet. Receipts show only the AwasConnect logo."}</p><input type="file" accept="image/*" aria-label="Society logo" onChange={logo} />
    {t?.logoKey && <button className="btn ghost" onClick={async () => { await api("/tenant/logo", "PATCH", { photoKey: null }); setN(x => x + 1); }}>Remove logo</button>}<p role="status">{msg}</p></div>; }
