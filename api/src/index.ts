import express from "express"; import "express-async-errors"; import helmet from "helmet"; import PDFDocument from "pdfkit"; import swaggerUi from "swagger-ui-express"; import nodemailer from "nodemailer"; import path from "path"; import cors from "cors"; import jwt from "jsonwebtoken"; import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client"; import { z } from "zod"; import admin from "firebase-admin"; import fs from "fs"; import crypto from "crypto"; import Razorpay from "razorpay"; import { Queue, Worker } from "bullmq"; import IORedis from "ioredis"; import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"; import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
const db = new PrismaClient(), app = express(), S = process.env.JWT_SECRET!;
if (process.env.NODE_ENV === "production" && (!S || S.length < 32 || S.startsWith("change-me"))) { console.error("Set JWT_SECRET to a random string of 32+ characters"); process.exit(1); }
process.on("unhandledRejection", e => console.error("unhandled", e));
app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }), cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : true }), express.json({ verify: (req: any, _res, buf) => { req.raw = buf; } }));
type Tok = { id: number; role: Role; tenantId: number | null; mc?: boolean };
const MSG402 = "This society's subscription has ended. Please contact your society admin.";
const tcache = new Map<number, { ok: boolean; t: number }>(); // subscription status, cached 30s
const tenantActive = async (id: number) => { const c = tcache.get(id); if (c && c.t > Date.now()) return c.ok;
  const t = await db.tenant.findUnique({ where: { id }, select: { suspended: true, planUntil: true } });
  const ok = !!t && !t.suspended && t.planUntil.getTime() + 7 * 864e5 > Date.now(); // 7 days grace after expiry
  tcache.set(id, { ok, t: Date.now() + 30000 }); return ok; };
const auth = (...roles: Role[]) => async (req: any, res: any, next: any) => {
  let t: Tok; try { t = jwt.verify((req.headers.authorization || "").slice(7), S) as Tok; } catch { return res.status(401).json({ error: "Login required" }); }
  if (roles.length && !roles.includes(t.role)) return res.status(403).json({ error: "Not allowed" });
  if (t.role !== "SUPER_ADMIN" && t.tenantId && !(await tenantActive(t.tenantId))) return res.status(402).json({ error: MSG402 });
  if (t.mc && req.path !== "/auth/change-password") return res.status(403).json({ error: "Please set a new password first." }); // blocks everything until the temporary password is replaced
  req.u = t; next(); };
app.set("trust proxy", 1); // assumes exactly one reverse proxy (nginx) in front; remove if the API is exposed directly
const mem = new Map<string, { n: number; t: number }>(); const rr = process.env.REDIS_URL ? new IORedis(process.env.REDIS_URL) : null;
const rlGet = async (k: string) => rr ? +((await rr.get(k)) || 0) : ((m) => (m && m.t > Date.now() ? m.n : 0))(mem.get(k));
const rlInc = async (k: string) => { if (rr) { const n = await rr.incr(k); if (n === 1) await rr.expire(k, 900); return n; }
  if (mem.size > 5000) for (const [x, v] of mem) if (v.t < Date.now()) mem.delete(x);
  const m = mem.get(k); if (!m || m.t < Date.now()) { mem.set(k, { n: 1, t: Date.now() + 9e5 }); return 1; } return ++m.n; };
const rlClear = async (k: string) => { if (rr) await rr.del(k); else mem.delete(k); };
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const issue = async (u: { id: number; role: Role; tenantId: number | null; mustChange?: boolean }) => {
  const rt = crypto.randomBytes(48).toString("hex"); // only the hash is stored, so a database leak does not leak sessions
  await db.refreshToken.create({ data: { tokenHash: sha(rt), userId: u.id, expiresAt: new Date(Date.now() + 30 * 864e5) } });
  return { token: jwt.sign({ id: u.id, role: u.role, tenantId: u.tenantId, mc: !!u.mustChange }, S, { expiresIn: "15m" }), refreshToken: rt, role: u.role, mustChange: !!u.mustChange }; };
app.post("/auth/login", async (req, res) => {
  const ip = req.ip || "x", k1 = `rl:${ip}:${String(req.body.email || "").toLowerCase().slice(0, 120)}`, k2 = `rl:ip:${ip}`;
  if ((await rlGet(k1)) >= 5 || (await rlGet(k2)) >= 30) return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  const u = await db.user.findUnique({ where: { email: String(req.body.email) } });
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password))) { await rlInc(k1); await rlInc(k2); return res.status(401).json({ error: "Wrong email or password" }); }
  await rlClear(k1);
  if (!u.approved) return res.status(403).json({ error: "Your registration is waiting for approval by your society admin." });
  if (u.tenantId && u.role !== "SUPER_ADMIN" && !(await tenantActive(u.tenantId))) return res.status(402).json({ error: MSG402 });
  await db.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } }); res.json(await issue(u)); });
// Rotation: each refresh token works once. Reusing an old one (after a 10s grace for two tabs) means it was copied, so every session of that user ends.
app.post("/auth/refresh", async (req, res) => {
  const bad = () => res.status(401).json({ error: "Please log in again" });
  const t = await db.refreshToken.findUnique({ where: { tokenHash: sha(String(req.body.refreshToken || "")) } }); if (!t) return bad();
  if (t.revokedAt) { if (Date.now() - t.revokedAt.getTime() > 10000) await db.refreshToken.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: new Date() } }); return bad(); }
  if (t.expiresAt < new Date()) return bad();
  if ((await db.refreshToken.updateMany({ where: { id: t.id, revokedAt: null }, data: { revokedAt: new Date() } })).count !== 1) return bad();
  const u = await db.user.findUnique({ where: { id: t.userId } }); if (!u || !u.approved) return bad(); if (u.tenantId && u.role !== "SUPER_ADMIN" && !(await tenantActive(u.tenantId))) return res.status(402).json({ error: MSG402 }); res.json(await issue(u)); }); // role and society are re-read, so changes apply
app.post("/auth/logout", async (req, res) => { await db.refreshToken.updateMany({ where: { tokenHash: sha(String(req.body.refreshToken || "")), revokedAt: null }, data: { revokedAt: new Date() } }); res.json({ ok: true }); });
// ---------- Forgot password by email ----------
const mailer = process.env.SMTP_HOST ? nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587), secure: process.env.SMTP_PORT === "465", auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined }) : null;
const WEB = (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, "");
app.post("/auth/forgot", async (r, s) => { // always the same answer, so nobody can use this to find out which emails are registered
  const ok = () => s.json({ ok: true }), email = String(r.body?.email || "").trim().toLowerCase().slice(0, 120), ip = `fg:${r.ip || "x"}`, ek = `fg:${email}`;
  if (!email || (await rlGet(ip)) >= 5 || (await rlGet(ek)) >= 3) return ok(); await rlInc(ip); await rlInc(ek);
  const u = await db.user.findUnique({ where: { email } }); if (!u) return ok();
  await db.passwordReset.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 864e5) } } });
  const tok = crypto.randomBytes(32).toString("hex"); await db.passwordReset.create({ data: { tokenHash: sha(tok), userId: u.id, expiresAt: new Date(Date.now() + 30 * 60000) } });
  const link = `${WEB}/reset?token=${tok}`;
  if (mailer) mailer.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: u.email, subject: "Reset your AwasConnect password", text: `Hello ${u.name},\n\nUse this link to choose a new password. It works for 30 minutes and only once:\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
    html: `<p>Hello ${u.name.replace(/[<>&]/g, "")},</p><p><a href="${link}">Choose a new password</a></p><p>The link works for 30 minutes and only once. If you did not ask for this, you can ignore this email.</p>` }).catch(e => console.error("mail failed:", e.message));
  else if (process.env.NODE_ENV !== "production") console.log("Password reset link (SMTP not set):", link);
  ok(); });
app.post("/auth/reset", async (r, s) => {
  const b = z.object({ token: z.string().length(64), password: Pw }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "The new password needs 8 or more characters" });
  const bad = () => s.status(400).json({ error: "This link has expired or was already used. Please ask for a new one." });
  const t = await db.passwordReset.findUnique({ where: { tokenHash: sha(b.data.token) } }); if (!t || t.usedAt || t.expiresAt < new Date()) return bad();
  if ((await db.passwordReset.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } })).count !== 1) return bad(); // one use only, even if clicked twice at once
  await db.$transaction([db.user.update({ where: { id: t.userId }, data: { password: await bcrypt.hash(b.data.password, 10), mustChange: false } }), db.refreshToken.deleteMany({ where: { userId: t.userId } })]); s.json({ ok: true }); });
// SEO: public read, Super Admin write
app.get("/seo/:page", async (r, s) => s.json(await db.seoSetting.findUnique({ where: { page: r.params.page } })));
app.get("/seo", auth("SUPER_ADMIN"), async (_r, s) => s.json(await db.seoSetting.findMany()));
const Seo = z.object({ title: z.string().max(70), description: z.string().max(320), keywords: z.string(), ogImage: z.string(), canonical: z.string(), robots: z.string(), jsonLd: z.string().refine(v => { try { JSON.parse(v); return true; } catch { return false; } }, "JSON-LD must be valid JSON") });
app.put("/seo/:page", auth("SUPER_ADMIN"), async (r, s) => {
  if (!["home", "login"].includes(r.params.page)) return s.status(400).json({ error: "Unknown page" });
  const d = Seo.safeParse(r.body); if (!d.success) return s.status(400).json(d.error.flatten());
  s.json(await db.seoSetting.upsert({ where: { page: r.params.page }, update: d.data, create: { page: r.params.page, ...d.data } })); });
// Visitor flow. tenantId and flat always come from the token / DB, never from the client.
// WhatsApp Business Cloud API: one approved template with two text slots ({{1}} title, {{2}} message). Residents opt in under Profile.
const WA = process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE ? { token: process.env.WHATSAPP_TOKEN, id: process.env.WHATSAPP_PHONE_ID, tpl: process.env.WHATSAPP_TEMPLATE, lang: process.env.WHATSAPP_LANG || "en" } : null;
async function sendWhatsApp(userIds: number[], title: string, body: string) {
  if (!WA || !userIds.length) return; const us = await db.user.findMany({ where: { id: { in: userIds }, whatsapp: true, phone: { not: null } }, select: { phone: true } });
  for (const u of us) { const r = await fetch(`https://graph.facebook.com/v20.0/${WA.id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${WA.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: `91${u.phone}`, type: "template", template: { name: WA.tpl, language: { code: WA.lang }, components: [{ type: "body", parameters: [{ type: "text", text: title.replace(/\s+/g, " ").slice(0, 60) }, { type: "text", text: body.replace(/\s+/g, " ").slice(0, 300) }] }] } }) });
    if (!r.ok) console.error("whatsapp send failed", r.status, await r.text()); } }
const fbFile = process.env.FIREBASE_SERVICE_ACCOUNT_FILE || "";
const fb = fbFile && fs.existsSync(fbFile) && fs.statSync(fbFile).isFile() ? admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync(fbFile, "utf8"))) }) : null;
if (!fb) console.log("Firebase not configured: push is logged only. Set FIREBASE_SERVICE_ACCOUNT_FILE.");
const notify = async (userIds: number[], title: string, body = "Open AwasConnect to respond") => {
  sendWhatsApp(userIds, title, body).catch(e => console.error("whatsapp failed", e)); // only people who switched it on, only if the Meta credentials are set
  if (!fb) return console.log("PUSH (not sent):", userIds.length, "users:", title);
  const rows = await db.deviceToken.findMany({ where: { userId: { in: userIds } } });
  for (let i = 0; i < rows.length; i += 500) { const part = rows.slice(i, i + 500); // FCM allows 500 tokens per call
    const r = await fb.messaging().sendEachForMulticast({ tokens: part.map(x => x.token), notification: { title, body }, data: { type: "alert" },
      android: { priority: "high", notification: { channelId: "gate", sound: "default" } }, apns: { payload: { aps: { sound: "default" } } } });
    const dead = part.filter((_, k) => !r.responses[k].success && /not-registered|invalid-argument|invalid-registration/.test(r.responses[k].error?.code ?? "")).map(x => x.token);
    if (dead.length) await db.deviceToken.deleteMany({ where: { token: { in: dead } } }); } };
app.post("/devices", auth(), async (r: any, s) => { const b = z.object({ token: z.string().min(20).max(255), platform: z.string().default("android") }).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Invalid device token" });
  await db.deviceToken.upsert({ where: { token: b.data.token }, update: { userId: r.u.id, platform: b.data.platform }, create: { ...b.data, userId: r.u.id } }); s.json({ ok: true }); });
app.delete("/devices/:token", auth(), async (r: any, s) => { await db.deviceToken.deleteMany({ where: { token: r.params.token, userId: r.u.id } }); s.json({ ok: true }); });
app.get("/flats/:flat/exists", auth("GUARD"), async (r: any, s) => s.json({ ok: !!(await db.user.findFirst({ where: { tenantId: r.u.tenantId, flat: r.params.flat, role: "RESIDENT" } })) }));
app.post("/visitors", auth("GUARD"), async (r: any, s) => {
  const b = z.object({ flat: z.string().min(1), name: z.string().min(1).max(80) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Flat and name are required" });
  const res = await db.user.findMany({ where: { tenantId: r.u.tenantId, flat: b.data.flat, role: "RESIDENT" } });
  if (!res.length) return s.status(404).json({ error: "No resident found in that flat" });
  const v = await db.visitor.create({ data: { tenantId: r.u.tenantId, ...b.data } });
  notify(res.map(x => x.id), `${b.data.name} is at the gate`, `Visitor for ${b.data.flat}. Tap to approve or reject.`).catch(e => console.error("push failed", e)); s.json(v); });
app.get("/visitors", auth("GUARD", "ADMIN", "RESIDENT"), async (r: any, s) => {
  const me = await db.user.findUnique({ where: { id: r.u.id } });
  s.json(await db.visitor.findMany({ where: { tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: me?.flat ?? "-" } : {}) }, orderBy: { id: "desc" }, take: 50 })); });
app.patch("/visitors/:id", auth("RESIDENT", "ADMIN"), async (r: any, s) => {
  const me = await db.user.findUnique({ where: { id: r.u.id } });
  const n = await db.visitor.updateMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, status: "PENDING", ...(r.u.role === "RESIDENT" ? { flat: me?.flat ?? "-" } : {}) }, data: { status: r.body.approve ? "APPROVED" : "REJECTED" } });
  s.json({ ok: n.count === 1 }); });
app.post("/visitors/:id/checkout", auth("GUARD"), async (r: any, s) => { await db.visitor.updateMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, status: "APPROVED" }, data: { status: "CHECKED_OUT" } }); s.json({ ok: true }); });

// ---------- Billing + Razorpay ----------
const rzp = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }) : null;
const hmac = (secret: string, data: string | Buffer) => crypto.createHmac("sha256", secret).update(data).digest("hex");
const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const flatOf = async (id: number) => (await db.user.findUnique({ where: { id } }))?.flat ?? "-";
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
async function genBills(tenantId: number, month: string) {
  const t = await db.tenant.findUnique({ where: { id: tenantId } }); if (!t) return 0;
  const flats = await db.user.findMany({ where: { tenantId, role: "RESIDENT", flat: { not: null } }, select: { flat: true }, distinct: ["flat"] });
  const r = await db.bill.createMany({ data: flats.map(f => ({ tenantId, flat: f.flat!, month, amount: t.maintenance })), skipDuplicates: true }); return r.count; }
app.post("/bills/generate", auth("ADMIN", "ACCOUNTANT"), async (r: any, s) => { const m = String(r.body.month); if (!MONTH.test(m)) return s.status(400).json({ error: "Month must look like 2026-12" }); s.json({ created: await genBills(r.u.tenantId, m) }); });
app.get("/bills", auth("RESIDENT", "ADMIN", "ACCOUNTANT"), async (r: any, s) => s.json(await db.bill.findMany({ where: { tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) }, orderBy: [{ month: "desc" }, { flat: "asc" }], take: 200 })));
app.get("/bills/summary", auth("ADMIN", "ACCOUNTANT"), async (r: any, s) => { const g = await db.bill.groupBy({ by: ["status"], where: { tenantId: r.u.tenantId }, _sum: { amount: true }, _count: true });
  s.json(Object.fromEntries(g.map(x => [x.status, { count: x._count, amount: x._sum.amount ?? 0 }]))); });
app.get("/bills/:id/receipt", auth("RESIDENT", "ADMIN", "ACCOUNTANT"), async (r: any, s) => {
  const b = await db.bill.findFirst({ where: { id: +r.params.id, tenantId: r.u.tenantId, status: "PAID", ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) } }); if (!b) return s.status(404).json({ error: "Receipt not found. Only paid bills have one." });
  const t = await db.tenant.findUnique({ where: { id: b.tenantId }, select: { name: true, logoKey: true } }), who = await db.user.findFirst({ where: { tenantId: b.tenantId, flat: b.flat, role: "RESIDENT" }, select: { name: true }, orderBy: { id: "asc" } });
  const safe = `${b.flat}-${b.month}`.replace(/[^A-Za-z0-9_-]/g, ""); s.setHeader("Content-Type", "application/pdf"); s.setHeader("Content-Disposition", `attachment; filename="receipt-${safe}.pdf"`);
  const d = new PDFDocument({ size: "A5", margin: 36 }); d.pipe(s); const logo = path.join(__dirname, "../assets/logo.png"); if (fs.existsSync(logo)) d.image(logo, 36, 30, { width: 54 });
  if (t?.logoKey && s3) { try { const o = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: t.logoKey })); d.image(Buffer.from(await o.Body!.transformToByteArray()), d.page.width - 36 - 54, 30, { fit: [54, 54] }); } catch (e) { console.error("society logo skipped", e); } } // the society's own logo, top right
  d.fillColor("#0B2A8C").font("Helvetica-Bold").fontSize(20).text("AwasConnect", 100, 38).fillColor("#51608f").font("Helvetica").fontSize(10).text("Maintenance payment receipt", 100, 62);
  d.moveTo(36, 100).lineTo(d.page.width - 36, 100).strokeColor("#cfdcff").stroke(); let y = 118;
  const line = (k: string, v: string, bold = false) => { d.fillColor("#51608f").font("Helvetica").fontSize(10).text(k, 36, y); d.fillColor("#0a1a4d").font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 14 : 11).text(v, 160, y - (bold ? 2 : 0), { width: d.page.width - 196 }); y += bold ? 30 : 24; };
  line("Society", t?.name ?? ""); line("Receipt no.", `AC-${String(b.id).padStart(6, "0")}`); line("Flat", b.flat); line("Resident", who?.name ?? "-"); line("For month", b.month); line("Payment ID", b.paymentId ?? "-");
  line("Paid on", (b.paidAt ?? new Date()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })); y += 6; line("Amount paid", `Rs ${(b.amount / 100).toFixed(2)}`, true);
  d.fillColor("#51608f").font("Helvetica").fontSize(8).text("This is a computer-generated receipt and needs no signature.", 36, d.page.height - 60, { align: "center", width: d.page.width - 72 }); d.end(); });
app.post("/bills/:id/pay", auth("RESIDENT"), async (r: any, s) => {
  if (!rzp) return s.status(503).json({ error: "Online payment is not set up yet. Ask your society admin." });
  const b = await db.bill.findFirst({ where: { id: +r.params.id, tenantId: r.u.tenantId, flat: await flatOf(r.u.id), status: "PENDING" } }); if (!b) return s.status(404).json({ error: "Bill not found or already paid" });
  const o = await rzp.orders.create({ amount: b.amount, currency: "INR", receipt: `bill_${b.id}` }); // amount comes from our DB, never from the client
  await db.bill.update({ where: { id: b.id }, data: { orderId: o.id } }); s.json({ orderId: o.id, amount: b.amount, keyId: process.env.RAZORPAY_KEY_ID }); });
const markPaid = (orderId: string, paymentId: string, amount?: number) => db.bill.updateMany({ where: { orderId, status: "PENDING", ...(amount ? { amount } : {}) }, data: { status: "PAID", paymentId, paidAt: new Date() } });
app.post("/payments/verify", auth("RESIDENT"), async (r: any, s) => { const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: sig } = r.body;
  if (!rzp || ![o, p, sig].every(x => typeof x === "string")) return s.status(400).json({ error: "Invalid payment details" });
  if (!same(hmac(process.env.RAZORPAY_KEY_SECRET!, `${o}|${p}`), sig)) return s.status(400).json({ error: "Payment signature does not match" });
  const mine = await db.bill.findFirst({ where: { orderId: o, tenantId: r.u.tenantId, flat: await flatOf(r.u.id) } }); if (!mine) return s.status(404).json({ error: "Bill not found" });
  await markPaid(o, p); s.json({ ok: true }); });
// Razorpay calls this even if the user closes the app mid-payment. Set the URL in Razorpay dashboard -> Webhooks (event: payment.captured).
app.post("/webhooks/razorpay", async (r: any, s) => { const sec = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!sec || !r.raw || !same(hmac(sec, r.raw), String(r.headers["x-razorpay-signature"] || ""))) return s.status(400).end();
  const e = r.body?.payload?.payment?.entity; if (r.body.event === "payment.captured" && e) await markPaid(e.order_id, e.id, e.amount);
  if (r.body.event === "payment_link.paid" && e) { const n = r.body.payload?.payment_link?.entity?.notes; if (n?.kind === "subscription") await creditSubscription(+n.tenantId, +n.months, e.amount, e.id); } s.json({ ok: true }); });
// Daily 09:00 IST: unpaid-bill nudges on the 5th, 10th, 15th and 20th; subscription-ending alerts to society admins at 7, 3 and 1 days left.
async function runReminders() {
  const day = ist().getUTCDate(), month = ist().toISOString().slice(0, 7);
  for (const t of await db.tenant.findMany({ where: { suspended: false } })) {
    if ([5, 10, 15, 20].includes(day)) { const due = await db.bill.findMany({ where: { tenantId: t.id, month, status: "PENDING" } });
      if (due.length) { const res = await db.user.findMany({ where: { tenantId: t.id, role: "RESIDENT", flat: { in: due.map(b => b.flat) } }, select: { id: true, flat: true } });
        for (const b of due) { const uids = res.filter(u => u.flat === b.flat).map(u => u.id); if (uids.length) await notify(uids, "Maintenance due", `Your ${month} maintenance of Rs ${(b.amount / 100).toFixed(0)} is pending. You can pay in the app.`); } } }
    const left = Math.ceil((t.planUntil.getTime() - Date.now()) / 864e5); if ([7, 3, 1].includes(left)) await notify(await ids(t.id, "ADMIN"), "Subscription ending", `Your AwasConnect plan ends in ${left} day(s). Please renew.`); } }
// Monthly auto-bills: 06:00 on the 1st, every society
if (process.env.REDIS_URL) { const conn = new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
  const q = new Queue("billing", { connection: conn });
  q.add("monthly", {}, { repeat: { pattern: "0 6 1 * *" }, removeOnComplete: true }); q.add("reminders", {}, { repeat: { pattern: "30 3 * * *" }, removeOnComplete: true }); // reminders: 09:00 India time, every day
  new Worker("billing", async job => { if (job.name === "reminders") return runReminders(); const m = new Date().toISOString().slice(0, 7); for (const t of await db.tenant.findMany()) await genBills(t.id, m); }, { connection: conn }); }

// ---------- Society admin + Super Admin onboarding ----------
const Pw = z.string().min(8).max(72), Email = z.string().email().max(120);
const dupe = (e: any, s: any) => e?.code === "P2002" ? s.status(409).json({ error: "That email is already registered" }) : null;
app.post("/tenants", auth("SUPER_ADMIN"), async (r, s) => {
  const b = z.object({ name: z.string().min(2).max(80), maintenance: z.number().int().min(0).max(1000000), price: z.number().int().min(0).max(10000000).default(0), adminName: z.string().min(2), adminEmail: Email, adminPassword: Pw }).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Check the society and admin details (password needs 8+ characters)" });
  try { const t = await db.tenant.create({ data: { name: b.data.name, joinCode: tmpCode(), maintenance: b.data.maintenance * 100, price: b.data.price * 100, planUntil: new Date(Date.now() + 30 * 864e5),
      users: { create: { name: b.data.adminName, email: b.data.adminEmail, role: "ADMIN", mustChange: true, password: await bcrypt.hash(b.data.adminPassword, 10) } } } }); s.json({ id: t.id }); }
  catch (e) { dupe(e, s) || s.status(500).json({ error: "Could not create society" }); } });
app.get("/tenants", auth("SUPER_ADMIN"), async (_r, s) => s.json((await db.tenant.findMany({ include: { _count: { select: { users: true } }, users: { where: { role: "ADMIN" }, select: { id: true, name: true, email: true }, take: 1 } }, orderBy: { id: "desc" } })).map(t => ({ id: t.id, name: t.name, maintenance: t.maintenance, people: t._count.users, plan: t.plan, price: t.price, planUntil: t.planUntil, suspended: t.suspended, admins: t.users }))));
// ---------- Demo requests from the public website ----------
app.post("/leads", async (r, s) => {
  if (r.body?.website) return s.json({ ok: true }); // hidden field: only bots fill it, so we pretend it worked
  const ip = `lead:${r.ip || "x"}`; if ((await rlGet(ip)) >= 5) return s.status(429).json({ error: "Too many requests. Please try again later." });
  const b = z.object({ name: z.string().trim().min(2).max(80), society: z.string().trim().min(2).max(120), city: z.string().trim().min(2).max(80), phone: z.string().transform(v => v.replace(/\D/g, "").slice(-10)).pipe(z.string().regex(/^[6-9]\d{9}$/)), flats: z.number().int().min(1).max(100000).optional() }).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Please check your name, society, city and a 10-digit mobile number" });
  await rlInc(ip); await db.lead.create({ data: b.data }); s.json({ ok: true }); });
app.get("/leads", auth("SUPER_ADMIN"), async (_r, s) => s.json(await db.lead.findMany({ orderBy: { id: "desc" }, take: 100 })));
app.patch("/leads/:id", auth("SUPER_ADMIN"), async (r, s) => { const n = await db.lead.updateMany({ where: { id: +r.params.id }, data: { status: r.body.status === "NEW" ? "NEW" : "CONTACTED" } }); s.json({ ok: n.count === 1 }); });
// Super Admin: plans, payments you collect from societies, suspend/resume, revenue
app.patch("/tenants/:id", auth("SUPER_ADMIN"), async (r, s) => {
  const b = z.object({ plan: z.enum(["TRIAL", "BASIC", "PRO"]).optional(), price: z.number().int().min(0).max(10000000).optional(), suspended: z.boolean().optional() }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Invalid update" });
  const n = await db.tenant.updateMany({ where: { id: +r.params.id }, data: { ...b.data, price: b.data.price === undefined ? undefined : b.data.price * 100 } }); tcache.delete(+r.params.id); s.json({ ok: n.count === 1 }); });
app.post("/tenants/:id/extend", auth("SUPER_ADMIN"), async (r, s) => {
  const b = z.object({ months: z.number().int().min(1).max(24), amount: z.number().int().min(0).max(10000000), note: z.string().max(200).optional() }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Enter months (1-24) and the amount received in rupees" });
  const t = await db.tenant.findUnique({ where: { id: +r.params.id } }); if (!t) return s.status(404).json({ error: "Society not found" });
  const until = new Date(Math.max(Date.now(), t.planUntil.getTime())); until.setMonth(until.getMonth() + b.data.months); // extends from today, or from the old end date if still running
  await db.$transaction([db.tenant.update({ where: { id: t.id }, data: { planUntil: until, plan: t.plan === "TRIAL" ? "BASIC" : t.plan } }), db.subPayment.create({ data: { tenantId: t.id, months: b.data.months, amount: b.data.amount * 100, note: b.data.note } })]);
  tcache.delete(t.id); s.json({ planUntil: until }); });
app.get("/revenue", auth("SUPER_ADMIN"), async (_r, s) => { const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const [all, mon, ts] = await Promise.all([db.subPayment.aggregate({ _sum: { amount: true } }), db.subPayment.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: m0 } } }), db.tenant.findMany({ select: { price: true, suspended: true, planUntil: true } })]);
  const live = ts.filter(t => !t.suspended && t.planUntil > now);
  s.json({ total: all._sum.amount ?? 0, month: mon._sum.amount ?? 0, mrr: live.reduce((a, t) => a + t.price, 0), active: live.length, ended: ts.length - live.length }); });
// A society pays its AwasConnect subscription through a Razorpay payment link; the signed webhook then extends the plan by itself.
async function creditSubscription(tenantId: number, months: number, amount: number, paymentId: string) {
  if (!(months >= 1 && months <= 24)) return; const t = await db.tenant.findUnique({ where: { id: tenantId } }); if (!t) return;
  const until = new Date(Math.max(Date.now(), t.planUntil.getTime())); until.setMonth(until.getMonth() + months);
  try { await db.$transaction([db.subPayment.create({ data: { tenantId, months, amount, paymentId, note: "Razorpay payment link" } }), db.tenant.update({ where: { id: tenantId }, data: { planUntil: until, plan: t.plan === "TRIAL" ? "BASIC" : t.plan } })]); tcache.delete(tenantId); }
  catch (e: any) { if (e.code !== "P2002") throw e; } } // P2002 = this payment was already credited (Razorpay retries webhooks)
app.post("/tenants/:id/payment-link", auth("SUPER_ADMIN"), async (r, s) => {
  if (!rzp) return s.status(503).json({ error: "Razorpay keys are not set on the server" });
  const m = z.number().int().min(1).max(24).safeParse(r.body.months); if (!m.success) return s.status(400).json({ error: "Months must be between 1 and 24" });
  const t = await db.tenant.findUnique({ where: { id: +r.params.id }, include: { users: { where: { role: "ADMIN" }, take: 1 } } }); if (!t) return s.status(404).json({ error: "Society not found" });
  if (!t.price) return s.status(400).json({ error: "Set this society's monthly price first" });
  const a = t.users[0], l: any = await rzp.paymentLink.create({ amount: t.price * m.data, currency: "INR", description: `AwasConnect subscription, ${m.data} month(s), ${t.name}`.slice(0, 250), customer: a ? { name: a.name, email: a.email } : undefined,
    notify: { email: false, sms: false }, reminder_enable: false, notes: { kind: "subscription", tenantId: String(t.id), months: String(m.data) } } as any);
  let emailed = false; if (mailer && a) { await mailer.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: a.email, subject: `AwasConnect subscription for ${t.name}`, text: `Hello ${a.name},\n\nPlease pay the AwasConnect subscription for ${m.data} month(s) (Rs ${(t.price * m.data / 100).toFixed(2)}) here:\n${l.short_url}\n\nYour plan extends automatically once the payment is done.` }).then(() => { emailed = true; }).catch(e => console.error("mail failed:", e.message)); }
  s.json({ url: l.short_url, emailed }); });
app.get("/tenant", auth("ADMIN", "ACCOUNTANT"), async (r: any, s) => s.json(await db.tenant.findUnique({ where: { id: r.u.tenantId }, select: { name: true, maintenance: true, joinCode: r.u.role === "ADMIN", logoKey: true } })));
app.patch("/tenant/fee", auth("ADMIN"), async (r: any, s) => { const f = z.number().int().min(0).max(1000000).safeParse(r.body.maintenance); if (!f.success) return s.status(400).json({ error: "Enter the monthly fee in rupees" });
  await db.tenant.update({ where: { id: r.u.tenantId }, data: { maintenance: f.data * 100 } }); s.json({ ok: true }); }); // applies to bills created from now on
app.get("/users", auth("ADMIN"), async (r: any, s) => s.json(await db.user.findMany({ where: { tenantId: r.u.tenantId }, select: { id: true, name: true, email: true, role: true, flat: true, approved: true }, orderBy: [{ role: "asc" }, { flat: "asc" }] })));
app.post("/users", auth("ADMIN"), async (r: any, s) => {
  const b = z.object({ name: z.string().min(2).max(80), email: Email, password: Pw, role: z.enum(["RESIDENT", "GUARD", "ACCOUNTANT", "FACILITY"]), flat: z.string().max(20).optional() }).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Check name, email and password (8+ characters)" });
  if (b.data.role === "RESIDENT" && !b.data.flat?.trim()) return s.status(400).json({ error: "Flat number is required for a resident" });
  try { const u = await db.user.create({ data: { ...b.data, flat: b.data.role === "RESIDENT" ? b.data.flat!.trim().toUpperCase() : null, password: await bcrypt.hash(b.data.password, 10), mustChange: true, tenantId: r.u.tenantId }, select: { id: true } }); s.json(u); }
  catch (e) { dupe(e, s) || s.status(500).json({ error: "Could not add person" }); } });
// Bulk import residents from a CSV (parsed in the browser). Valid rows are created, bad ones come back with the reason.
const PWCHARS = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alike letters (i, l, o)
app.post("/users/bulk", auth("ADMIN"), async (r: any, s) => {
  const rows: any[] = Array.isArray(r.body.rows) ? r.body.rows : []; if (!rows.length || rows.length > 300) return s.status(400).json({ error: "Send between 1 and 300 residents at a time" });
  const Row = z.object({ name: z.string().trim().min(2).max(80), email: Email, flat: z.string().trim().min(1).max(20), password: z.string().min(8).max(72).optional() });
  const skipped: { row: number; email: string; reason: string }[] = [], good: { i: number; d: z.infer<typeof Row> }[] = [], seen = new Set<string>();
  rows.forEach((x, i) => { const p = Row.safeParse({ ...x, password: x?.password || undefined }); const em = String(x?.email || "").toLowerCase();
    if (!p.success) skipped.push({ row: i + 1, email: em, reason: "Check name, email and flat" }); else if (seen.has(em)) skipped.push({ row: i + 1, email: em, reason: "Repeated in this file" }); else { seen.add(em); good.push({ i, d: p.data }); } });
  const have = new Set((await db.user.findMany({ where: { email: { in: good.map(g => g.d.email) } }, select: { email: true } })).map(u => u.email.toLowerCase()));
  const todo = good.filter(g => { if (have.has(g.d.email.toLowerCase())) { skipped.push({ row: g.i + 1, email: g.d.email, reason: "Already registered" }); return false; } return true; });
  const data: any[] = [], made: { name: string; email: string; flat: string; password?: string }[] = [];
  for (let i = 0; i < todo.length; i += 20) await Promise.all(todo.slice(i, i + 20).map(async ({ d }) => { const pw = d.password ?? Array.from({ length: 8 }, () => PWCHARS[crypto.randomInt(PWCHARS.length)]).join("");
    const flat = d.flat.toUpperCase(); data.push({ name: d.name, email: d.email.toLowerCase(), flat, role: "RESIDENT", mustChange: true, tenantId: r.u.tenantId, password: await bcrypt.hash(pw, 10) }); made.push({ name: d.name, email: d.email.toLowerCase(), flat, password: d.password ? undefined : pw }); }));
  if (data.length) await db.user.createMany({ data, skipDuplicates: true });
  s.json({ created: made, skipped: skipped.sort((a, b) => a.row - b.row) }); }); // generated passwords are returned once and never stored in readable form
const tmpPw = () => Array.from({ length: 8 }, () => PWCHARS[crypto.randomInt(PWCHARS.length)]).join("");
app.post("/auth/change-password", auth(), async (r: any, s) => {
  const k = `cp:${r.u.id}`; if ((await rlGet(k)) >= 5) return s.status(429).json({ error: "Too many wrong tries. Try again in 15 minutes." });
  const b = z.object({ current: z.string().max(72), next: Pw }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "The new password needs 8 or more characters" });
  const u = await db.user.findUnique({ where: { id: r.u.id } });
  if (!u || !(await bcrypt.compare(b.data.current, u.password))) { await rlInc(k); return s.status(400).json({ error: "Current password is wrong" }); }
  if (b.data.next === b.data.current) return s.status(400).json({ error: "Choose a password different from the current one" });
  await db.$transaction([db.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(b.data.next, 10), mustChange: false } }), db.refreshToken.deleteMany({ where: { userId: u.id } })]); // every other device is logged out
  await rlClear(k); s.json(await issue({ ...u, mustChange: false })); });
// Reset = new temporary password shown once, and the person must replace it at next login. (Email self-service reset needs SMTP and is not built.)
const reset = (who: (r: any) => any) => async (r: any, s: any) => { const pw = tmpPw(), id = +r.params.id;
  const n = await db.user.updateMany({ where: { id, ...who(r) }, data: { password: await bcrypt.hash(pw, 10), mustChange: true } }); if (n.count !== 1) return s.status(404).json({ error: "Person not found" });
  await db.refreshToken.deleteMany({ where: { userId: id } }); s.json({ password: pw }); };
app.post("/users/:id/reset-password", auth("ADMIN"), reset((r: any) => ({ tenantId: r.u.tenantId, role: { notIn: ["ADMIN", "SUPER_ADMIN"] } })));
app.post("/admins/:id/reset-password", auth("SUPER_ADMIN"), reset(() => ({ role: "ADMIN" })));
app.delete("/users/:id", auth("ADMIN"), async (r: any, s) => { const id = +r.params.id; if (id === r.u.id) return s.status(400).json({ error: "You cannot remove yourself" });
  const n = await db.user.deleteMany({ where: { id, tenantId: r.u.tenantId, role: { notIn: ["ADMIN", "SUPER_ADMIN"] } } }); await db.deviceToken.deleteMany({ where: { userId: id } }); await db.refreshToken.deleteMany({ where: { userId: id } }); s.json({ ok: n.count === 1 }); });

// ---------- Photos (S3-compatible: AWS S3, Cloudflare R2, DigitalOcean Spaces) ----------
// Browser/app uploads straight to the bucket with a short-lived signed URL; files are private and shown through signed links.
const BUCKET = process.env.S3_BUCKET || "";
const s3 = BUCKET && process.env.S3_KEY && process.env.S3_SECRET ? new S3Client({ region: process.env.S3_REGION || "auto", endpoint: process.env.S3_ENDPOINT || undefined, forcePathStyle: !!process.env.S3_ENDPOINT, credentials: { accessKeyId: process.env.S3_KEY, secretAccessKey: process.env.S3_SECRET } }) : null;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const okKey = (k: any, tenantId: number) => typeof k === "string" && /^\d+\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(k) && k.startsWith(`${tenantId}/`); // a key from another society is rejected
const withPhoto = async <T extends { photoKey?: string | null }>(rows: T[]) => Promise.all(rows.map(async x => ({ ...x, photoUrl: x.photoKey && s3 ? await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: x.photoKey }), { expiresIn: 900 }) : null })));
app.post("/uploads/sign", auth("RESIDENT", "GUARD", "ADMIN"), async (r: any, s) => {
  if (!s3) return s.status(503).json({ error: "Photo upload is not set up yet. You can continue without a photo." });
  const b = z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp"]), size: z.number().int().min(1).max(5 * 1024 * 1024) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Use a JPG, PNG or WebP photo under 5 MB" });
  const key = `${r.u.tenantId}/${crypto.randomUUID()}.${EXT[b.data.type]}`;
  const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: b.data.type, ContentLength: b.data.size }), { expiresIn: 300, signableHeaders: new Set(["content-type", "content-length"]) });
  s.json({ url, key }); });
app.post("/parcels", auth("GUARD"), async (r: any, s) => {
  const b = z.object({ flat: z.string().trim().min(1).max(20), courier: z.string().trim().min(2).max(60), photoKey: z.string().optional() }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Flat and courier name are required" });
  if (b.data.photoKey && !okKey(b.data.photoKey, r.u.tenantId)) return s.status(400).json({ error: "Invalid photo" });
  const flat = b.data.flat.toUpperCase(), res = await db.user.findMany({ where: { tenantId: r.u.tenantId, flat, role: "RESIDENT" } }); if (!res.length) return s.status(404).json({ error: "No resident found in that flat" });
  const p = await db.parcel.create({ data: { ...b.data, flat, tenantId: r.u.tenantId } });
  notify(res.map(x => x.id), "Parcel at the gate", `${p.courier} parcel for ${flat}. Collect it from security.`).catch(console.error); s.json(p); });
app.get("/parcels", auth("GUARD", "RESIDENT"), async (r: any, s) => s.json(await withPhoto(await db.parcel.findMany({ where: { tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) }, orderBy: { id: "desc" }, take: 60 }))));
app.post("/parcels/:id/collect", auth("GUARD"), async (r: any, s) => { const n = await db.parcel.updateMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, status: "RECEIVED" }, data: { status: "COLLECTED", collectedAt: new Date() } }); s.json({ ok: n.count === 1 }); });

// ---------- Pre-approved guests (6-digit code) ----------
app.post("/guests", auth("RESIDENT"), async (r: any, s) => {
  const b = z.object({ name: z.string().trim().min(2).max(80), hours: z.number().int().min(1).max(72).default(24) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Enter the guest's name" });
  const flat = await flatOf(r.u.id); await db.guest.deleteMany({ where: { validUntil: { lt: new Date(Date.now() - 7 * 864e5) } } });
  for (let i = 0; i < 5; i++) { try { return s.json(await db.guest.create({ data: { tenantId: r.u.tenantId, flat, userId: r.u.id, name: b.data.name, code: String(crypto.randomInt(0, 1000000)).padStart(6, "0"), validUntil: new Date(Date.now() + b.data.hours * 36e5) } })); } catch (e: any) { if (e.code !== "P2002") throw e; } }
  s.status(500).json({ error: "Could not make a code. Please try again." }); });
app.get("/guests", auth("RESIDENT"), async (r: any, s) => s.json(await db.guest.findMany({ where: { tenantId: r.u.tenantId, flat: await flatOf(r.u.id) }, orderBy: { id: "desc" }, take: 30 })));
app.delete("/guests/:id", auth("RESIDENT"), async (r: any, s) => { const n = await db.guest.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, flat: await flatOf(r.u.id), usedAt: null } }); s.json({ ok: n.count === 1 }); });
app.post("/guests/verify", auth("GUARD"), async (r: any, s) => {
  const k = `g:${r.u.id}`; if ((await rlGet(k)) >= 10) return s.status(429).json({ error: "Too many wrong codes. Try again in 15 minutes." });
  const code = String(r.body.code || "").replace(/\D/g, ""); const g = code.length === 6 ? await db.guest.findFirst({ where: { tenantId: r.u.tenantId, code, usedAt: null, validUntil: { gt: new Date() } } }) : null;
  if (!g || (await db.guest.updateMany({ where: { id: g.id, usedAt: null }, data: { usedAt: new Date() } })).count !== 1) { await rlInc(k); return s.status(404).json({ error: "Invalid, used or expired code" }); }
  const v = await db.visitor.create({ data: { tenantId: r.u.tenantId, flat: g.flat, name: g.name, status: "APPROVED" } }); // shows in gate activity, guard can check out
  notify([g.userId], `${g.name} has arrived`, "Entered with your pre-approved code.").catch(console.error); s.json({ visitor: v, flat: g.flat, name: g.name }); });
// ---------- Facility booking (1-hour slots, society time = IST) ----------
const ist = () => new Date(Date.now() + 19800000), today = () => ist().toISOString().slice(0, 10);
app.get("/facilities", auth(), async (r: any, s) => s.json(await db.facility.findMany({ where: { tenantId: r.u.tenantId }, orderBy: { id: "asc" } })));
app.post("/facilities", auth("ADMIN"), async (r: any, s) => {
  const b = z.object({ name: z.string().trim().min(2).max(80), openHour: z.number().int().min(0).max(23), closeHour: z.number().int().min(1).max(24), maxPerFlatPerDay: z.number().int().min(1).max(12).default(2) }).refine(v => v.closeHour > v.openHour).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Enter a name and opening hours (closing must be after opening)" }); s.json(await db.facility.create({ data: { ...b.data, tenantId: r.u.tenantId } })); });
app.delete("/facilities/:id", auth("ADMIN"), async (r: any, s) => { const n = await db.facility.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId } }); s.json({ ok: n.count === 1 }); });
app.get("/facilities/:id/slots", auth("RESIDENT", "ADMIN"), async (r: any, s) => {
  const date = String(r.query.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return s.status(400).json({ error: "Pick a date" });
  const f = await db.facility.findFirst({ where: { id: +r.params.id, tenantId: r.u.tenantId } }); if (!f) return s.status(404).json({ error: "Facility not found" });
  const flat = r.u.role === "RESIDENT" ? await flatOf(r.u.id) : "", taken = await db.booking.findMany({ where: { facilityId: f.id, date } });
  s.json(Array.from({ length: f.closeHour - f.openHour }, (_, i) => { const hour = f.openHour + i, b = taken.find(x => x.hour === hour); return { hour, taken: !!b, mine: !!b && b.flat === flat, past: date < today() || (date === today() && hour <= ist().getUTCHours()) }; })); });
app.post("/bookings", auth("RESIDENT"), async (r: any, s) => {
  const b = z.object({ facilityId: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hour: z.number().int().min(0).max(23) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Pick a facility, date and time" });
  const f = await db.facility.findFirst({ where: { id: b.data.facilityId, tenantId: r.u.tenantId } }); if (!f || b.data.hour < f.openHour || b.data.hour >= f.closeHour) return s.status(400).json({ error: "That time is outside opening hours" });
  if (b.data.date < today() || (b.data.date === today() && b.data.hour <= ist().getUTCHours())) return s.status(400).json({ error: "That time has already passed" });
  const flat = await flatOf(r.u.id); if ((await db.booking.count({ where: { facilityId: f.id, date: b.data.date, flat } })) >= f.maxPerFlatPerDay) return s.status(400).json({ error: `Your flat can book at most ${f.maxPerFlatPerDay} slot(s) a day here` });
  try { s.json(await db.booking.create({ data: { ...b.data, tenantId: r.u.tenantId, flat, userId: r.u.id } })); } catch (e: any) { e.code === "P2002" ? s.status(409).json({ error: "That slot was just taken. Pick another." }) : s.status(500).json({ error: "Could not book" }); } });
app.get("/bookings", auth("RESIDENT", "ADMIN"), async (r: any, s) => s.json(await db.booking.findMany({ where: { tenantId: r.u.tenantId, date: { gte: today() }, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) }, include: { facility: { select: { name: true } } }, orderBy: [{ date: "asc" }, { hour: "asc" }], take: 100 })));
app.delete("/bookings/:id", auth("RESIDENT", "ADMIN"), async (r: any, s) => { const n = await db.booking.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) } }); s.json({ ok: n.count === 1 }); });
// ---------- Family members + vehicles ----------
const plate = (v: any) => String(v || "").toUpperCase().replace(/[\s-]/g, "");
app.get("/family", auth("RESIDENT"), async (r: any, s) => s.json(await db.family.findMany({ where: { tenantId: r.u.tenantId, flat: await flatOf(r.u.id) }, orderBy: { id: "asc" } })));
app.post("/family", auth("RESIDENT"), async (r: any, s) => {
  const b = z.object({ name: z.string().trim().min(2).max(80), relation: z.string().trim().min(2).max(30), phone: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal("").transform(() => undefined)) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Enter a name, the relation and (optionally) a 10-digit mobile number" });
  const flat = await flatOf(r.u.id); if ((await db.family.count({ where: { tenantId: r.u.tenantId, flat } })) >= 10) return s.status(400).json({ error: "You can add up to 10 family members" });
  s.json(await db.family.create({ data: { ...b.data, tenantId: r.u.tenantId, flat, userId: r.u.id } })); });
app.delete("/family/:id", auth("RESIDENT"), async (r: any, s) => { const n = await db.family.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, flat: await flatOf(r.u.id) } }); s.json({ ok: n.count === 1 }); });
app.get("/vehicles", auth("RESIDENT", "ADMIN"), async (r: any, s) => s.json(await db.vehicle.findMany({ where: { tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) }, orderBy: [{ flat: "asc" }, { id: "asc" }], take: 500 })));
app.post("/vehicles", auth("RESIDENT"), async (r: any, s) => {
  const b = z.object({ number: z.string().transform(plate).pipe(z.string().regex(/^[A-Z0-9]{4,12}$/)), type: z.enum(["CAR", "BIKE", "OTHER"]) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Enter a valid vehicle number, for example MH12AB1234" });
  const flat = await flatOf(r.u.id); if ((await db.vehicle.count({ where: { tenantId: r.u.tenantId, flat } })) >= 6) return s.status(400).json({ error: "You can register up to 6 vehicles" });
  try { s.json(await db.vehicle.create({ data: { ...b.data, tenantId: r.u.tenantId, flat, userId: r.u.id } })); } catch (e: any) { e.code === "P2002" ? s.status(409).json({ error: "This vehicle number is already registered in the society" }) : s.status(500).json({ error: "Could not add the vehicle" }); } });
app.delete("/vehicles/:id", auth("RESIDENT", "ADMIN"), async (r: any, s) => { const n = await db.vehicle.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) } }); s.json({ ok: n.count === 1 }); });
app.get("/vehicles/lookup", auth("GUARD"), async (r: any, s) => { const number = plate(r.query.number); if (number.length < 4) return s.status(400).json({ error: "Enter the vehicle number" });
  const v = await db.vehicle.findFirst({ where: { tenantId: r.u.tenantId, number } }); s.json(v ? { found: true, flat: v.flat, type: v.type } : { found: false }); });
// Society admin overview (today = India time)
app.get("/dashboard", auth("ADMIN"), async (r: any, s) => {
  const tid = r.u.tenantId, n = ist(), start = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - 19800000), month = n.toISOString().slice(0, 7);
  const [residents, visitorsToday, pendingVisitors, openComplaints, parcelsWaiting, bookingsToday, bills] = await Promise.all([
    db.user.count({ where: { tenantId: tid, role: "RESIDENT" } }), db.visitor.count({ where: { tenantId: tid, createdAt: { gte: start } } }), db.visitor.count({ where: { tenantId: tid, status: "PENDING" } }),
    db.complaint.count({ where: { tenantId: tid, status: { not: "RESOLVED" } } }), db.parcel.count({ where: { tenantId: tid, status: "RECEIVED" } }), db.booking.count({ where: { tenantId: tid, date: today() } }),
    db.bill.groupBy({ by: ["status"], where: { tenantId: tid, month }, _sum: { amount: true }, _count: true })]);
  const g = (st: string) => { const x = bills.find(b => b.status === st); return { count: x?._count ?? 0, amount: x?._sum.amount ?? 0 }; };
  s.json({ residents, visitorsToday, pendingVisitors, openComplaints, parcelsWaiting, bookingsToday, month, paid: g("PAID"), pending: g("PENDING") }); });
// ---------- Complaints + Notices ----------
const ids = async (tenantId: number, role: Role) => (await db.user.findMany({ where: { tenantId, role }, select: { id: true } })).map(x => x.id);
const LBL: Record<string, string> = { OPEN: "open", IN_PROGRESS: "in progress", RESOLVED: "resolved" };
app.post("/complaints", auth("RESIDENT"), async (r: any, s) => {
  const b = z.object({ title: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000), photoKey: z.string().optional() }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Add a short title and describe the problem" });
  if (b.data.photoKey && !okKey(b.data.photoKey, r.u.tenantId)) return s.status(400).json({ error: "Invalid photo" });
  const c = await db.complaint.create({ data: { ...b.data, tenantId: r.u.tenantId, userId: r.u.id, flat: await flatOf(r.u.id) } });
  notify(await ids(r.u.tenantId, "ADMIN"), "New complaint", `${c.flat}: ${c.title}`).catch(console.error); s.json(c); });
app.get("/complaints", auth("RESIDENT", "ADMIN", "FACILITY"), async (r: any, s) => s.json(await withPhoto(await db.complaint.findMany({ where: { tenantId: r.u.tenantId, ...(r.u.role === "RESIDENT" ? { flat: await flatOf(r.u.id) } : {}) }, orderBy: { id: "desc" }, take: 100 }))));
app.patch("/complaints/:id", auth("ADMIN", "FACILITY"), async (r: any, s) => {
  const b = z.object({ status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]).optional(), note: z.string().max(500).optional(), assignedTo: z.number().int().nullable().optional() }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Invalid update" });
  if (b.data.assignedTo !== undefined && r.u.role !== "ADMIN") return s.status(403).json({ error: "Only the society admin can assign" });
  if (b.data.assignedTo && !(await db.user.findFirst({ where: { id: b.data.assignedTo, tenantId: r.u.tenantId, role: "FACILITY" } }))) return s.status(400).json({ error: "Pick a facility manager from your society" });
  const c = await db.complaint.findFirst({ where: { id: +r.params.id, tenantId: r.u.tenantId } }); if (!c) return s.status(404).json({ error: "Complaint not found" });
  await db.complaint.update({ where: { id: c.id }, data: b.data });
  if (b.data.status && b.data.status !== c.status) notify([c.userId], "Complaint update", `"${c.title}" is now ${LBL[b.data.status]}`).catch(console.error); s.json({ ok: true }); });
app.post("/notices", auth("ADMIN"), async (r: any, s) => {
  const b = z.object({ title: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(4000) }).safeParse(r.body); if (!b.success) return s.status(400).json({ error: "Add a title and the notice text" });
  const n = await db.notice.create({ data: { ...b.data, tenantId: r.u.tenantId } });
  notify(await ids(r.u.tenantId, "RESIDENT"), "New notice", b.data.title).catch(console.error); s.json(n); });
app.get("/notices", auth(), async (r: any, s) => s.json(await db.notice.findMany({ where: { tenantId: r.u.tenantId }, orderBy: { id: "desc" }, take: 30 })));
app.delete("/notices/:id", auth("ADMIN"), async (r: any, s) => { const n = await db.notice.deleteMany({ where: { id: +r.params.id, tenantId: r.u.tenantId } }); s.json({ ok: n.count === 1 }); });
// ---------- Website text the Super Admin can edit ----------
const CONTENT: Record<string, string> = { heroEyebrow: "Apartment management, made simple", heroTitle: "Your society,", heroAccent: "connected.", heroLead: "AwasConnect brings the gate, maintenance bills, complaints, parcels and notices of your society into one app that residents, guards and managers all use.",
  featuresTitle: "Everything your society needs", featuresSub: "One platform instead of notebooks, WhatsApp groups and cash registers.", howTitle: "How a visitor is handled", howSub: "The most common moment at any gate, done in three steps.",
  rolesTitle: "Built for everyone in the society", rolesSub: "Each person sees only what their role needs.", demoTitle: "See it in your society", demoText: "Tell us a little about your society. We will call you and show how AwasConnect works for your gate, your bills and your residents.", footerNote: "All rights reserved." };
app.get("/content", async (_r, s) => s.json({ ...CONTENT, ...Object.fromEntries((await db.siteContent.findMany()).map(x => [x.key, x.value])) }));
app.put("/content", auth("SUPER_ADMIN"), async (r, s) => { const v = r.body?.values; if (!v || typeof v !== "object") return s.status(400).json({ error: "Nothing to save" }); const ops: any[] = [];
  for (const [k, val] of Object.entries(v)) { if (!(k in CONTENT) || typeof val !== "string" || val.length > 400) return s.status(400).json({ error: `Invalid text for ${k} (max 400 characters)` });
    const t = val.trim(); ops.push(t ? db.siteContent.upsert({ where: { key: k }, update: { value: t }, create: { key: k, value: t } }) : db.siteContent.deleteMany({ where: { key: k } })); } // empty text = back to the default
  await db.$transaction(ops); s.json({ ok: true }); });
// ---------- My profile ----------
app.get("/me", auth(), async (r: any, s) => s.json(await db.user.findUnique({ where: { id: r.u.id }, select: { name: true, email: true, role: true, flat: true, phone: true, whatsapp: true } })));
app.patch("/me", auth(), async (r: any, s) => {
  const b = z.object({ name: z.string().trim().min(2).max(80).optional(), phone: z.string().regex(/^[6-9]\d{9}$/).nullable().optional(), whatsapp: z.boolean().optional() }).safeParse({ ...r.body, phone: r.body?.phone === "" ? null : r.body?.phone });
  if (!b.success) return s.status(400).json({ error: "Check your name and your 10-digit mobile number" }); const me = await db.user.findUnique({ where: { id: r.u.id } });
  if (b.data.whatsapp && !(b.data.phone !== undefined ? b.data.phone : me?.phone)) return s.status(400).json({ error: "Add your mobile number to get WhatsApp messages" });
  await db.user.update({ where: { id: r.u.id }, data: { ...b.data, ...(b.data.phone === null ? { whatsapp: false } : {}) } }); s.json({ ok: true }); });
// ---------- Residents register themselves with the society join code; the admin approves ----------
const tmpCode = () => Array.from({ length: 8 }, () => PWCHARS[crypto.randomInt(PWCHARS.length)]).join("").toUpperCase();
app.post("/register", async (r, s) => {
  const k = `rg:${r.ip || "x"}`; if ((await rlGet(k)) >= 5) return s.status(429).json({ error: "Too many tries. Please try again in 15 minutes." });
  const b = z.object({ code: z.string().trim().min(4).max(12), name: z.string().trim().min(2).max(80), email: Email, flat: z.string().trim().min(1).max(20), password: Pw }).safeParse(r.body);
  if (!b.success) return s.status(400).json({ error: "Check all fields. The password needs 8 or more characters." }); await rlInc(k);
  const t = await db.tenant.findUnique({ where: { joinCode: b.data.code.toUpperCase() } }); if (!t) return s.status(404).json({ error: "That society code is not correct" });
  if (!(await tenantActive(t.id))) return s.status(400).json({ error: "This society is not active right now. Please contact the society office." });
  try { await db.user.create({ data: { name: b.data.name, email: b.data.email.toLowerCase(), flat: b.data.flat.toUpperCase(), role: "RESIDENT", tenantId: t.id, approved: false, password: await bcrypt.hash(b.data.password, 10) } });
    notify(await ids(t.id, "ADMIN"), "New registration", `${b.data.name} (${b.data.flat.toUpperCase()}) wants to join. Please approve.`).catch(console.error); s.json({ ok: true }); }
  catch (e) { dupe(e, s) || s.status(500).json({ error: "Could not register. Please try again." }); } });
app.post("/users/:id/approve", auth("ADMIN"), async (r: any, s) => { const n = await db.user.updateMany({ where: { id: +r.params.id, tenantId: r.u.tenantId, approved: false }, data: { approved: true } });
  if (n.count === 1) notify([+r.params.id], "Registration approved", "You can now log in to AwasConnect.").catch(console.error); s.json({ ok: n.count === 1 }); });
app.post("/tenant/join-code", auth("ADMIN"), async (r: any, s) => { const on = r.body?.enable !== false;
  for (let i = 0; i < 5; i++) { const c = on ? tmpCode() : null; try { await db.tenant.update({ where: { id: r.u.tenantId }, data: { joinCode: c } }); return s.json({ joinCode: c }); } catch (e: any) { if (e.code !== "P2002") throw e; } } s.status(500).json({ error: "Try again" }); });
app.patch("/tenant/logo", auth("ADMIN"), async (r: any, s) => { const k = r.body?.photoKey ?? null; if (k !== null && !okKey(k, r.u.tenantId)) return s.status(400).json({ error: "Invalid photo" });
  await db.tenant.update({ where: { id: r.u.tenantId }, data: { logoKey: k } }); s.json({ ok: true }); });
// ---------- Reports (date ranges are India days, max one year) ----------
const dayRange = (from: string, to: string) => { const f = /^\d{4}-\d{2}-\d{2}$/; if (!f.test(from) || !f.test(to)) return null; const a = new Date(from + "T00:00:00Z").getTime() - 19800000, b = new Date(to + "T00:00:00Z").getTime() - 19800000 + 864e5; return b > a && b - a <= 366 * 864e5 ? { gte: new Date(a), lt: new Date(b) } : null; };
app.get("/reports/visitors", auth("ADMIN"), async (r: any, s) => { const rg = dayRange(String(r.query.from || ""), String(r.query.to || "")); if (!rg) return s.status(400).json({ error: "Pick a start and an end date (up to one year)" });
  const flat = String(r.query.flat || "").trim().toUpperCase(); s.json(await db.visitor.findMany({ where: { tenantId: r.u.tenantId, createdAt: rg, ...(flat ? { flat } : {}) }, orderBy: { id: "desc" }, take: 2000 })); });
app.get("/reports/bills", auth("ADMIN", "ACCOUNTANT"), async (r: any, s) => { const m = String(r.query.month || ""); if (!MONTH.test(m)) return s.status(400).json({ error: "Month must look like 2026-12" });
  s.json(await db.bill.findMany({ where: { tenantId: r.u.tenantId, month: m }, orderBy: { flat: "asc" }, take: 2000 })); });
// ---------- API documentation (open /docs; made by `npm run docs`) ----------
if (process.env.ENABLE_DOCS === "1" || process.env.NODE_ENV !== "production") { try { app.use("/docs", swaggerUi.serve, swaggerUi.setup(JSON.parse(fs.readFileSync(path.join(__dirname, "../openapi.json"), "utf8")))); } catch (e) { console.error("API docs not loaded:", (e as Error).message); } }
app.get("/health", async (_r, s) => { await db.$queryRaw`SELECT 1`; s.json({ ok: true }); });
app.use((e: any, _r: any, s: any, _n: any) => { console.error(e); s.status(500).json({ error: "Something went wrong. Please try again." }); });
app.listen(4000, () => console.log("API on :4000"));
