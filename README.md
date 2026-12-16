# AwasConnect

Developer ke liye project ka naksha: ARCHITECTURE.md
Pehli baar chalane ke liye QUICKSTART.md dekho.
Run: `docker compose up --build`  → Web http://localhost:3000 · Admin http://localhost:3000/admin · API :4000
Super Admin login: super@awasconnect.in / Admin@12345 (change immediately)
Flutter: `cd mobile && flutter create . && flutter pub get && flutter run`
Demo logins (password Demo@12345): guard@sunrise.in (/guard), priya@sunrise.in (/resident, flat A-101)
Flow: guard adds visitor for A-101 -> resident hears chime + voice -> Approve -> guard sees "Approved" -> Check out.
Push: api/src/index.ts `notify()` is a stub; connect firebase-admin there.

## Push notifications (Firebase)
1. Firebase console -> create project -> add Android app (and iOS). Download google-services.json to mobile/android/app/ and GoogleService-Info.plist to mobile/ios/Runner/.
2. Project settings -> Service accounts -> Generate key -> save as secrets/firebase.json (API reads it; without it push is only logged).
3. iOS also needs an APNs key uploaded in Firebase and the Push Notifications capability in Xcode. Test on a real iPhone, not the simulator.
4. Android 8+: the API sends to channel "gate". Flutter creates it by default only for "high_importance_channel"; if sound is silent, create a "gate" channel with flutter_local_notifications.

## Billing + Razorpay
1. Razorpay dashboard (Test mode) -> API keys. Run: `RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx docker compose up --build`
2. Webhooks -> add https://YOUR-DOMAIN/webhooks/razorpay (needs a public URL; use ngrok locally), event payment.captured, same webhook secret.
3. Accountant: accounts@sunrise.in (/accounts) creates bills or waits for the auto-job (06:00 on the 1st). Resident pays at /resident.
4. Society fee is Tenant.maintenance in paise (default 250000 = Rs 2,500).
5. Razorpay test UPI success id: success@razorpay. Go live only after KYC.

## Onboarding a society
1. Super Admin (/admin) -> "Add a society": name, monthly fee, first admin's login.
2. That admin logs in at /society, then adds residents (with flat), guards, accountants.
3. Demo admin: admin@sunrise.in (Demo@12345).

## Sessions
Access token 15 min, refresh token 30 days, rotated on every use (api/src/index.ts). Web saves it in localStorage per portal; app in secure storage. Removing a user ends their sessions. For production, move the web refresh token to an HttpOnly cookie on the same domain (api.yourdomain.com + yourdomain.com).

## Also in this build
Login limit: 5 wrong tries per email+IP (30 per IP) -> 15 min wait; uses Redis when REDIS_URL is set. Complaints (resident files, admin assigns, facility resolves, resident gets push), notices (admin posts, residents get push). Demo facility: facility@sunrise.in (/facility).

## Photos + parcels (S3-compatible storage)
Set S3_BUCKET, S3_KEY, S3_SECRET (+ S3_ENDPOINT for Cloudflare R2 / DigitalOcean Spaces, S3_REGION for AWS) when running docker compose. Keep the bucket PRIVATE.
The web uploads straight from the browser, so add a CORS rule on the bucket: allow PUT from your web domain, header Content-Type. The app needs no CORS.
Without S3 settings everything still works, just without photos. Guard logs parcels (/guard), resident is pushed and sees them in /resident, guard taps "Handed over".
Android camera: add <uses-permission android:name="android.permission.CAMERA"/>; iOS Info.plist: NSCameraUsageDescription.

## Subscriptions (your revenue)
Super Admin (/admin): each society starts on a 30-day trial. Record what a society pays ("Add payment": months + amount) and the plan extends. Suspend/Resume blocks or restores a whole society. After expiry there is a 7-day grace, then logins and API calls return "subscription ended". Revenue cards show this month, all time and monthly recurring. Payments are recorded by you (bank/UPI); automatic Razorpay billing of societies is not built.

## Logo + public website
Your logo is in web/public/logo.png (hero), web/app/icon.png (browser tab), mobile/assets (splash + app icon). Run `dart run flutter_launcher_icons` once in mobile/ to create the Android/iOS launcher icons.
Website "Book a demo" saves requests; Super Admin sees them under /admin -> Demo requests with tap-to-call.

## Guest codes + facility booking
Resident creates a 6-digit code for a guest (6h/1d/3d). Guard types it at the gate -> entry is logged as approved and the resident is pushed. Wrong codes are limited (10 per 15 min per guard).
Admin (/society) adds facilities with opening hours; residents book 1-hour slots. Double booking is blocked by a database rule. Slot times use India time (IST).

## CSV import
/society -> Import residents. Template has name,email,flat. Up to 300 per file. Generated temporary passwords are returned once for the admin to download. People added by an admin or by CSV must set their own password at first login (web and app).

## Passwords
First login with a temporary password forces a new one (API blocks everything else until then). "Change password" is in the web top bar; changing it logs out other devices. Forgot password: Society admin -> People -> Reset password (temporary password shown once); Super Admin can reset a society admin the same way. Self-service reset by email needs SMTP and is not built yet.

## Vehicles + family
Resident adds vehicles (number normalised, one number can belong to one flat in a society) and family members. Guard types a number under "Check a vehicle": registered -> flat shown, otherwise treat as visitor.

## Going live (one server)
1. Server with Docker, ports 80/443 open; DNS A records for WEB_DOMAIN and API_DOMAIN point to it.
2. `cp .env.example .env`, fill DB_PASSWORD and JWT_SECRET (`openssl rand -hex 32`), `docker compose -f docker-compose.prod.yml up -d --build`.
3. Change the demo/seed passwords at once (super@awasconnect.in / Admin@12345), or remove the demo users in api/src/seed.ts before first start.
4. Backups: `docker compose exec db mysqldump -uroot -p awas > backup.sql` daily (cron) and copy off the server.
5. Database changes use `prisma db push` on start (fine for a first launch). Move to `prisma migrate` before you have real data you cannot lose.
6. Razorpay webhook URL: https://API_DOMAIN/webhooks/razorpay. Health check: https://API_DOMAIN/health

## PDF receipts
Paid bills have a PDF receipt (receipt no., society, flat, resident, month, amount, payment ID, date). Residents: Receipt button in Bills (web) or the PDF icon (app, opens the share sheet). Accountant/Admin: Receipt button in All bills.

## Society admin on mobile
Admin logs into the app and gets Overview (residents, visitors today, waiting at gate, open complaints, parcels, bookings, this month's collection), People (search), Complaints (start/resolve) and Notices (post/delete). The same overview is at the top of /society on the web. Accountant (collection, create bills, bill list) and Facility manager (complaints) also have app screens; only Super Admin is web-only.

## Forgot password by email
"Forgot password?" on every login page -> /forgot -> email with a link (30 minutes, one use) -> /reset. Needs SMTP_* (see .env.example); WEB_URL must be the public website address. Without SMTP in development the link is printed in the API log; in production nothing is sent. The answer never reveals whether an email is registered; limits: 5 requests per IP and 3 per email every 15 minutes. Resetting logs the person out of every device.

## Society subscription by Razorpay link
/admin -> society -> "Payment link": months -> a Razorpay payment link (price x months) is made, copied for you (WhatsApp it) and emailed to the society admin when SMTP is set. When they pay, the signed webhook extends the plan and records the payment on its own; a retried webhook cannot credit it twice. In Razorpay -> Webhooks also tick the event `payment_link.paid` (plus `payment.captured`). "Add payment" stays for cash/UPI/bank payments.
#   a w a s  
 