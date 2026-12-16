"use client";
import { useState } from "react"; import { usePoll } from "./Portal"; import { chime, say } from "./Voice"; import { downloadPdf } from "./download";
const rupee = (p: number) => "Rs " + (p / 100).toLocaleString("en-IN");
const loadRzp = () => new Promise<boolean>(res => { if ((window as any).Razorpay) return res(true); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => res(true); s.onerror = () => res(false); document.body.appendChild(s); });
export default function Bills({ api }: { api: any }) {
  const [msg, setMsg] = useState(""); const [n, setN] = useState(0);
  const bills = usePoll<any[]>(async () => { n; return (await api("/bills")).data; }, 5000);
  const pay = async (b: any) => { setMsg("");
    const o = await api(`/bills/${b.id}/pay`, "POST"); if (!o.ok) return setMsg(o.data.error);
    if (!(await loadRzp())) return setMsg("Could not load the payment window. Check your internet.");
    new (window as any).Razorpay({ key: o.data.keyId, order_id: o.data.orderId, amount: o.data.amount, currency: "INR", name: "AwasConnect", description: `Maintenance ${b.month}`, theme: { color: "#1473E6" },
      handler: async (r: any) => { const v = await api("/payments/verify", "POST", r); if (v.ok) { chime(); say("Payment received. Thank you."); setMsg("Payment received. Receipt is below."); setN(x => x + 1); } else setMsg(v.data.error); } }).open(); };
  const receipt = async (b: any) => setMsg(await downloadPdf(api, `/bills/${b.id}/receipt`, `receipt-${b.flat}-${b.month}.pdf`));
  return <div className="panel"><h2>Maintenance bills</h2><p role="status">{msg}</p>{!bills?.length && <p>No bills yet. They appear on the 1st of each month.</p>}
    {bills?.map(b => <div key={b.id} className="row"><b>{b.month}</b> {rupee(b.amount)}<span className={"pill " + (b.status === "PAID" ? "APPROVED" : "PENDING")}>{b.status === "PAID" ? "Paid" : "Due"}</span>
      {b.status === "PENDING" ? <button className="btn o" onClick={() => pay(b)}>Pay now</button> : <button className="btn" onClick={() => receipt(b)}>Receipt (PDF)</button>}</div>)}</div>; }
