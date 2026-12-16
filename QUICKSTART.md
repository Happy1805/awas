# AwasConnect: pehli baar chalana aur jaanchna

## 1. Kya chahiye
- **Docker Desktop** (Windows/Mac) ya Docker + Compose (Linux). Ye zaroori hai.
- Mobile app ke liye (baad mein): Flutter SDK aur Android Studio.

## 2. Chalana (5 minute)
1. Zip ko unzip karo, us folder mein terminal kholo (jahan `docker-compose.yml` hai).
2. `docker compose up --build`
3. Pehli baar 3 se 5 minute lagte hain. Jab terminal mein `API on :4000` dikhe, tab ready hai.
4. Browser mein kholo: http://localhost:3000

Band karna: `Ctrl+C`. Poora data mita kar naye sire se: `docker compose down -v`

## 3. Demo logins
| Kaun | Kahan | Email | Password |
|---|---|---|---|
| Super Admin (aap) | /admin | super@awasconnect.in | Admin@12345 |
| Society admin | /society | admin@sunrise.in | Demo@12345 |
| Accountant | /accounts | accounts@sunrise.in | Demo@12345 |
| Facility manager | /facility | facility@sunrise.in | Demo@12345 |
| Guard | /guard | guard@sunrise.in | Demo@12345 |
| Resident (flat A-101) | /resident | priya@sunrise.in | Demo@12345 |

## 4. 15 minute ki jaanch (is order mein)
Har step ke saamne likha hai kya dikhna chahiye. Jo na dikhe, wo mujhe bhejo.

1. **Website:** http://localhost:3000 par home page, upar menu, hero mein logo. "Book a demo" form bharkar bhejo, "Thank you" dikhna chahiye.
2. **Super Admin:** /admin par login. Demo request list mein dikhni chahiye. SEO ka title badlo, Save dabao, home page reload karke tab ka title dekho.
3. **Nayi society:** /admin mein "Add a society" bharo. Phir us admin se /society par login karo. Pehle login par **naya password** maangna chahiye.
4. **Visitor (do browser windows):**
   - Window 1: /resident par priya se login. Ek baar page par click karo (awaaz ke liye).
   - Window 2: /guard par guard se login. Flat `A-101`, naam daalkar "Ask resident" dabao.
   - Window 1 mein 3 second ke andar chime baje aur "X is at the gate" bole, Approve dikhe.
   - Approve karo. Window 2 mein "Approved" aaye. Check out dabao.
5. **Guest code:** resident "Guest codes" mein code banao. Guard "Guest code" mein wo code daale. "allow entry" dikhna chahiye. Wahi code dobara daalo to "Invalid, used or expired".
6. **Parcel:** guard A-101 ke liye parcel log kare. Resident ke "Parcels" mein dikhe. Guard "Handed over" dabaye.
7. **Complaint aur notice:** resident complaint bheje. /society mein dikhe, "Start work", "Mark resolved". Admin se notice post karo, resident ke "Notice board" mein dikhe.
8. **Facility:** /society mein "Add facility" (jaise Clubhouse 6 se 22). Resident "Facilities" mein ek slot book kare. Wahi slot doosra resident nahi le paye.
9. **Bill:** /accounts par is mahine ka bill banao (`2026-12` jaisa). Resident ke "Maintenance bills" mein "Pay now" dikhe. Razorpay keys ke bina "Online payment is not set up yet" aana theek hai. Keys ke saath test payment `success@razorpay` se.
10. **CSV import:** /society mein template download karo, 2 naam bharo, import karo, login list download karo, ek resident se login karke dekho naya password maangta hai.
11. **Password bhoolna:** /forgot par email daalo. SMTP ke bina link terminal mein (`docker compose logs api`) chhapta hai.

12. **Resident khud register:** /society mein "Resident sign-up" ka code dikhta hai (demo: `SUNRISE1`). /register par naya resident bharo, phir /society ke People mein "Approve" dabao. Approve se pehle uska login "waiting for approval" kahega.
13. **Reports:** /society mein "Reports" se visitor log (tareekh aur flat se) aur bills dekho, "Download CSV" dabao.
14. **Website ka text aur SEO:** /admin mein "Website text" badlo, home page reload karo. "Page SEO" mein Home aur Login dono page chun sakte ho. `http://localhost:3000/sitemap.xml` aur `/robots.txt` bhi dekho.
15. **Profile:** resident apne profile mein mobile number daalkar WhatsApp alert chalu kare (WhatsApp ke liye Meta ka setup chahiye, LAUNCH_CHECKLIST.md dekho).
16. **API documents:** http://localhost:4000/docs
17. **Apne aap jaanch:** `cd api && npx tsx test/smoke.ts` (docker chal raha ho). 20 se zyada jaanch hoti hain, aur aakhir mein "X passed, Y failed" aata hai. Ismein 11 second ka intezaar hota hai, jo theek hai.

## 5. Mobile app (jab web theek chal jaye)
```
cd mobile
flutter create .          # android/ios folders banata hai, ek hi baar
flutter pub get
dart run flutter_launcher_icons
flutter run               # Android emulator par
```
- **Android emulator:** API ka address apne aap `10.0.2.2:4000` hai, kuch nahi badalna.
- **Asli phone:** `flutter run --dart-define=API=http://<apne-PC-ka-IP>:4000` (phone aur PC ek hi WiFi par).
- **iPhone simulator:** `--dart-define=API=http://localhost:4000`
- Camera ke liye: Android `AndroidManifest.xml` mein `CAMERA` permission, iOS `Info.plist` mein `NSCameraUsageDescription`.
- Push (Firebase) baad mein, README mein likha hai. Uske bina app chalta hai.

## 6. Aam dikkatein
| Dikkat | Kya karo |
|---|---|
| `port is already allocated` (3000, 3306, 4000) | Jo program us port par chal raha hai use band karo, ya `docker-compose.yml` mein port badlo |
| `Cannot connect to the Docker daemon` | Docker Desktop kholo aur ruko |
| API shuru hote hi band ho gayi | `docker compose logs api --tail 80` chalao, aakhri lines bhejo |
| Website khuli par login/data nahi | Browser ke F12 Console mein laal error dekho. API chal rahi hai? http://localhost:4000/health kholo, `{"ok":true}` aana chahiye |
| Pehli baar database error | 1 minute ruko, `docker compose restart api` |
| Awaaz nahi aa rahi | Page par ek baar click karo, browser pehle click ke bina awaaz nahi chalne deta |

## 7. Mujhe error kaise bhejein
1. `docker compose logs api --tail 80` ka output
2. Browser ke F12 Console ka laal error, ya screenshot
3. Kya karte waqt aaya (kaun sa step)
