"use client";
import { useState } from "react";
function parseCsv(t: string): string[][] { const out: string[][] = []; let row: string[] = [], cell = "", q = false; t = t.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(x => x.trim())) out.push(row); row = []; } else cell += c; }
  row.push(cell); if (row.some(x => x.trim())) out.push(row); return out; }
const esc = (v: string) => { v = /^[=+\-@]/.test(v) ? "'" + v : v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }; // stops spreadsheet formula tricks
const save = (name: string, lines: string[][]) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.map(l => l.map(esc).join(",")).join("\n")], { type: "text/csv" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
export default function ImportResidents({ api, onDone }: { api: any; onDone: () => void }) {
  const [rows, setRows] = useState<any[]>([]), [msg, setMsg] = useState(""), [res, setRes] = useState<any>(null), [busy, setBusy] = useState(false);
  const pick = async (e: any) => { const f: File | undefined = e.target.files?.[0]; setRes(null); setRows([]); if (!f) return; if (f.size > 300000) return setMsg("That file is too big. Use a CSV under 300 KB.");
    const t = parseCsv(await f.text()); if (t.length < 2) return setMsg("The file is empty. Use the template.");
    const h = t[0].map(x => x.trim().toLowerCase()), ix = (k: string) => h.indexOf(k); if (ix("name") < 0 || ix("email") < 0 || ix("flat") < 0) return setMsg("First row must have the columns: name, email, flat (password is optional).");
    const d = t.slice(1).map(r => ({ name: (r[ix("name")] || "").trim(), email: (r[ix("email")] || "").trim(), flat: (r[ix("flat")] || "").trim(), password: ix("password") >= 0 ? (r[ix("password")] || "").trim() : "" }));
    setMsg(d.length > 300 ? "Max 300 residents at a time. Split the file." : `${d.length} residents ready.`); setRows(d.length > 300 ? [] : d); };
  const go = async () => { setBusy(true); const r = await api("/users/bulk", "POST", { rows }); setBusy(false); if (!r.ok) return setMsg(r.data.error); setRes(r.data); setRows([]); setMsg(`${r.data.created.length} added, ${r.data.skipped.length} skipped.`); onDone(); };
  return <div className="panel"><h2>Import residents (CSV)</h2><p>One row per resident. Columns: name, email, flat. Leave password empty and we make a temporary one for each.</p>
    <button className="btn" onClick={() => save("residents-template.csv", [["name", "email", "flat", "password"], ["Priya Sharma", "priya@example.com", "A-101", ""], ["Rahul Verma", "rahul@example.com", "A-102", ""]])}>Download template</button>
    <input type="file" accept=".csv,text/csv" onChange={pick} aria-label="CSV file" /><p role="status">{msg}</p>
    {!!rows.length && <><div className="row"><span>{rows.slice(0, 3).map(r => `${r.name} (${r.flat})`).join(", ")}{rows.length > 3 ? ` and ${rows.length - 3} more` : ""}</span></div><button className="btn o" disabled={busy} onClick={go}>{busy ? "Importing..." : `Import ${rows.length} residents`}</button></>}
    {res && <>{!!res.created.length && <><p><b>Save the login list now.</b> Temporary passwords are shown only this once. Share each with the resident privately and ask them to keep it safe.</p>
        <button className="btn o" onClick={() => save("resident-logins.csv", [["name", "email", "flat", "temporary password"], ...res.created.map((c: any) => [c.name, c.email, c.flat, c.password ?? "(set by you)"])])}>Download login list</button></>}
      {res.skipped.map((s: any) => <div key={s.row} className="row">Row {s.row} {s.email}<span className="pill">{s.reason}</span></div>)}</>}</div>; }
