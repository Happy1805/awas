# Live jaane se pehle: wo kaam jo sirf aap kar sakte ho

## 1. Server aur domain
- [ ] Ek Linux server (2 CPU, 4 GB RAM kaafi hai shuru mein), Docker lagaya hua
- [ ] Domain kharido, DNS A records: `WEB_DOMAIN` aur `API_DOMAIN` server ke IP par
- [ ] `.env` bharo (`.env.example` se), `docker compose -f docker-compose.prod.yml up -d --build`
- [ ] Demo logins badlo ya hatao (`api/src/seed.ts`), pehle login par Super Admin ka password badlo
- [ ] Roz ka database backup (README mein command), aur backup server se bahar rakho

## 2. Razorpay (paise)
- [ ] Razorpay account, KYC poori (live jaane ke liye zaroori)
- [ ] Test mode mein pehle poora payment chalakar dekho (`success@razorpay`)
- [ ] Webhook: `https://API_DOMAIN/webhooks/razorpay`, events: `payment.captured` aur `payment_link.paid`, secret `.env` mein

## 3. Photo storage
- [ ] Private bucket (AWS S3 / Cloudflare R2 / DigitalOcean Spaces), keys `.env` mein
- [ ] Bucket par CORS: PUT allow, aapke `WEB_DOMAIN` se, header `Content-Type`

## 4. Email (password reset, subscription link)
- [ ] Koi SMTP (Gmail app password, Brevo, Zoho, Amazon SES). `SMTP_*` aur `SMTP_FROM` `.env` mein

## 5. Firebase push
- [ ] Firebase project, Android app (package name wahi jo Flutter mein hai) aur iOS app
- [ ] `google-services.json` -> `mobile/android/app/`, `GoogleService-Info.plist` -> `mobile/ios/Runner/`
- [ ] Service account key -> `secrets/firebase.json`
- [ ] iPhone: APNs key Firebase mein upload, Xcode mein Push Notifications capability

## 6. WhatsApp (optional, paise lagte hain)
- [ ] Meta Business account aur WhatsApp Business Cloud API (phone number verify)
- [ ] Ek template banao aur approve karao (Utility category), body mein do jagah: `{{1}}: {{2}}`
- [ ] `.env` mein `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE`
- [ ] Resident Profile mein number daalkar alert chalu kare. Jin ne chalu nahi kiya unhe kuch nahi jaata

## 7. Play Store (Android)
- [ ] Google Play Console account ($25 ek baar)
- [ ] `flutter create .` ke baad `android/app/build.gradle` mein apna `applicationId` (jaise `in.awasconnect.app`)
- [ ] Signing key banao (`keytool`) aur `key.properties` mein rakho, key kahin surakshit rakho
- [ ] `flutter build appbundle --release --dart-define=API=https://API_DOMAIN`
- [ ] Play Console: app ki jaankari, screenshots, privacy policy ka link, Data safety form, `.aab` upload, review ke liye bhejo

## 8. App Store (iPhone)
- [ ] Apple Developer account ($99 saal), Mac aur Xcode
- [ ] Bundle ID, signing, `flutter build ipa --release --dart-define=API=https://API_DOMAIN`
- [ ] App Store Connect: app record, screenshots, privacy policy, review notes mein demo login do
- [ ] Review mein kuch din lag sakte hain

## 9. Kanooni
- [ ] Privacy policy aur terms (website par page, store ke liye link). Is project mein ye likhe hue nahi hain
- [ ] Visitors ki photo/naam ka data kitne din rakhna hai, tay karo
