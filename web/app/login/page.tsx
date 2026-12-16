const portals = [["Resident", "Approve visitors, pay maintenance, raise complaints.", "/resident", "var(--blue)"], ["Security guard", "Log visitors, verify guest codes, hand over parcels.", "/guard", "var(--orange)"], ["Accountant", "Create bills and track collections.", "/accounts", "var(--green)"], ["Facility manager", "Handle complaints and upkeep.", "/facility", "var(--sun)"], ["Society admin", "Manage people, notices, facilities and fees.", "/society", "var(--navy)"]];
const API = process.env.API_INTERNAL || "http://localhost:4000";
export const dynamic = "force-dynamic";
export async function generateMetadata() { try { const s = await (await fetch(`${API}/seo/login`, { cache: "no-store" })).json(); return { title: s.title, description: s.description, keywords: s.keywords, robots: s.robots }; } catch { return { title: "Log in | AwasConnect" }; } }
export default function Login() { return <>
  <header className="nav"><div className="navin"><a href="/" className="navbrand"><img src="/logo.png" alt="" width={40} height={40} />AwasConnect</a></div></header>
  <section className="sec"><div className="wrap"><div className="sechead"><h1 style={{ fontSize: "clamp(2rem,4vw,3rem)", fontWeight: 900 }}>Choose your login</h1><p>Pick the portal that matches your role in the society.</p></div>
    <div className="grid4">{portals.map(([t, d, h, c]) => <a key={t} href={h} className="card linkcard" style={{ ["--c" as any]: c }}><h3>{t}</h3><p>{d}</p><b>Log in →</b></a>)}</div></div></section></>; }
