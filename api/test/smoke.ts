// Quick end-to-end check of the most important rules against a RUNNING API (demo data must be loaded).
//   cd api && API_URL=http://localhost:4000 npx tsx test/smoke.ts
const API = process.env.API_URL || "http://localhost:4000"; let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`); };
const call = async (path: string, method = "GET", body?: any, tok?: string) => { const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, d: await r.json().catch(() => ({})) as any }; };
const login = async (email: string, password: string) => (await call("/auth/login", "POST", { email, password })).d;
(async () => {
  ok("API is up", (await call("/health")).s === 200);
  ok("wrong password is rejected", (await call("/auth/login", "POST", { email: "guard@sunrise.in", password: "nope-nope" })).s === 401);
  const guard = await login("guard@sunrise.in", "Demo@12345"), res = await login("priya@sunrise.in", "Demo@12345"), sup = await login("super@awasconnect.in", "Admin@12345");
  ok("demo logins work", !!guard.token && !!res.token && !!sup.token);
  ok("guard cannot create bills", (await call("/bills/generate", "POST", { month: "2026-12" }, guard.token)).s === 403);
  ok("resident cannot open Super Admin data", (await call("/tenants", "GET", undefined, res.token)).s === 403);
  const v = await call("/visitors", "POST", { flat: "A-101", name: "Smoke Test Visitor" }, guard.token); ok("guard logs a visitor", v.s === 200 && v.d.id > 0, JSON.stringify(v.d));
  ok("visitor for an empty flat is refused", (await call("/visitors", "POST", { flat: "Z-999", name: "Nobody" }, guard.token)).s === 404);
  const list = await call("/visitors", "GET", undefined, res.token); ok("resident sees the visitor", Array.isArray(list.d) && list.d.some((x: any) => x.id === v.d.id));
  ok("resident approves", (await call(`/visitors/${v.d.id}`, "PATCH", { approve: true }, res.token)).d.ok === true);
  ok("a visitor cannot be decided twice", (await call(`/visitors/${v.d.id}`, "PATCH", { approve: false }, res.token)).d.ok === false);
  // another society must see nothing of Sunrise
  const stamp = Date.now(), email = `iso${stamp}@test.in`, made = await call("/tenants", "POST", { name: `Isolation Test ${stamp}`, maintenance: 1000, price: 0, adminName: "Iso Admin", adminEmail: email, adminPassword: "Temp@12345" }, sup.token);
  ok("Super Admin creates a society", made.s === 200, JSON.stringify(made.d));
  const a2 = await login(email, "Temp@12345"); ok("new admin must change the temporary password", a2.mustChange === true);
  ok("...and is blocked until they do", (await call("/visitors", "GET", undefined, a2.token)).s === 403);
  const ch = await call("/auth/change-password", "POST", { current: "Temp@12345", next: "Better@12345" }, a2.token); ok("password change works", ch.s === 200 && !!ch.d.token, JSON.stringify(ch.d));
  const seen = await call("/visitors", "GET", undefined, ch.d.token); ok("other society sees none of Sunrise's visitors", seen.s === 200 && seen.d.length === 0);
  const users = await call("/users", "GET", undefined, ch.d.token); ok("other society sees none of Sunrise's people", users.s === 200 && users.d.every((u: any) => !u.email.endsWith("@sunrise.in")));
  ok("other society cannot decide Sunrise's visitor", (await call(`/visitors/${v.d.id}`, "PATCH", { approve: false }, ch.d.token)).d.ok === false);
  // refresh token rotation
  const r1 = await call("/auth/refresh", "POST", { refreshToken: res.refreshToken }); ok("refresh token works once", r1.s === 200 && !!r1.d.refreshToken);
  await new Promise(r => setTimeout(r, 11000)); ok("reusing the old refresh token is refused", (await call("/auth/refresh", "POST", { refreshToken: res.refreshToken })).s === 401);
  ok("...and that ends the whole session family", (await call("/auth/refresh", "POST", { refreshToken: r1.d.refreshToken })).s === 401);
  // login limit (uses an email nobody owns)
  let last = 0; for (let i = 0; i < 6; i++) last = (await call("/auth/login", "POST", { email: `nobody${stamp}@x.in`, password: "wrong-password" })).s; ok("too many wrong logins are limited", last === 429, `last status ${last}`);
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
