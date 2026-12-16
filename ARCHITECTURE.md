# AwasConnect: project map (for developers)

Monorepo: `api/` (Node, Express, TypeScript, Prisma, MySQL), `web/` (Next.js 14, TypeScript), `mobile/` (Flutter, Riverpod/GoRouter/Dio), Docker Compose for local and production.

## Rules the code follows
- **One backend.** Web and app call the same REST API; permissions live only in `api/src/index.ts` (`auth(...roles)`).
- **Multi-tenant.** Every table carries `tenantId`. It always comes from the signed token, never from the request body. Residents are further limited to their own `flat`.
- **Sessions.** Access token 15 min, refresh token 30 days, rotated on every use; reuse of an old one ends all sessions of that user. Temporary passwords force a change (`mc` claim blocks every route except change-password).
- **Subscriptions.** Each society has `planUntil` (+7 days grace) and `suspended`; `auth` and login return HTTP 402 when it has ended.
- **Money.** Always integer paise. Bill amounts come from the database, payments are verified by HMAC signature (client callback and webhook), webhooks are idempotent.
- **Files.** Photos go straight to a private S3-compatible bucket with short signed URLs; keys must start with the caller's `tenantId/`.
- **Time.** Slots, "today" and receipts use India time (IST).

## Database models (19)
Tenant, User, Visitor, SeoSetting, DeviceToken, Bill, RefreshToken, Complaint, Notice, Parcel, SubPayment, Lead, Guest, Facility, Booking, Family, Vehicle, PasswordReset, SiteContent

## API endpoints (80), also at /docs
| Method | Path | Who |
|---|---|---|
| POST | `/auth/login` | Public |
| POST | `/auth/refresh` | Public |
| POST | `/auth/logout` | Public |
| POST | `/auth/forgot` | Public |
| POST | `/auth/reset` | Public |
| GET | `/seo/{page}` | Public |
| PUT | `/seo/{page}` | SUPER_ADMIN |
| GET | `/seo` | SUPER_ADMIN |
| POST | `/devices` | any logged-in user |
| DELETE | `/devices/{token}` | any logged-in user |
| GET | `/flats/{flat}/exists` | GUARD |
| POST | `/visitors` | GUARD |
| GET | `/visitors` | GUARD,ADMIN,RESIDENT |
| PATCH | `/visitors/{id}` | RESIDENT,ADMIN |
| POST | `/visitors/{id}/checkout` | GUARD |
| POST | `/bills/generate` | ADMIN,ACCOUNTANT |
| GET | `/bills` | RESIDENT,ADMIN,ACCOUNTANT |
| GET | `/bills/summary` | ADMIN,ACCOUNTANT |
| GET | `/bills/{id}/receipt` | RESIDENT,ADMIN,ACCOUNTANT |
| POST | `/bills/{id}/pay` | RESIDENT |
| POST | `/payments/verify` | RESIDENT |
| POST | `/webhooks/razorpay` | Public |
| POST | `/tenants` | SUPER_ADMIN |
| GET | `/tenants` | SUPER_ADMIN |
| POST | `/leads` | Public |
| GET | `/leads` | SUPER_ADMIN |
| PATCH | `/leads/{id}` | SUPER_ADMIN |
| PATCH | `/tenants/{id}` | SUPER_ADMIN |
| POST | `/tenants/{id}/extend` | SUPER_ADMIN |
| GET | `/revenue` | SUPER_ADMIN |
| POST | `/tenants/{id}/payment-link` | SUPER_ADMIN |
| GET | `/tenant` | ADMIN,ACCOUNTANT |
| PATCH | `/tenant/fee` | ADMIN |
| GET | `/users` | ADMIN |
| POST | `/users` | ADMIN |
| POST | `/users/bulk` | ADMIN |
| POST | `/auth/change-password` | any logged-in user |
| POST | `/users/{id}/reset-password` | ADMIN |
| POST | `/admins/{id}/reset-password` | SUPER_ADMIN |
| DELETE | `/users/{id}` | ADMIN |
| POST | `/uploads/sign` | RESIDENT,GUARD,ADMIN |
| POST | `/parcels` | GUARD |
| GET | `/parcels` | GUARD,RESIDENT |
| POST | `/parcels/{id}/collect` | GUARD |
| POST | `/guests` | RESIDENT |
| GET | `/guests` | RESIDENT |
| DELETE | `/guests/{id}` | RESIDENT |
| POST | `/guests/verify` | GUARD |
| GET | `/facilities` | any logged-in user |
| POST | `/facilities` | ADMIN |
| DELETE | `/facilities/{id}` | ADMIN |
| GET | `/facilities/{id}/slots` | RESIDENT,ADMIN |
| POST | `/bookings` | RESIDENT |
| GET | `/bookings` | RESIDENT,ADMIN |
| DELETE | `/bookings/{id}` | RESIDENT,ADMIN |
| GET | `/family` | RESIDENT |
| POST | `/family` | RESIDENT |
| DELETE | `/family/{id}` | RESIDENT |
| GET | `/vehicles` | RESIDENT,ADMIN |
| POST | `/vehicles` | RESIDENT |
| DELETE | `/vehicles/{id}` | RESIDENT,ADMIN |
| GET | `/vehicles/lookup` | GUARD |
| GET | `/dashboard` | ADMIN |
| POST | `/complaints` | RESIDENT |
| GET | `/complaints` | RESIDENT,ADMIN,FACILITY |
| PATCH | `/complaints/{id}` | ADMIN,FACILITY |
| POST | `/notices` | ADMIN |
| GET | `/notices` | any logged-in user |
| DELETE | `/notices/{id}` | ADMIN |
| GET | `/content` | Public |
| PUT | `/content` | SUPER_ADMIN |
| GET | `/me` | any logged-in user |
| PATCH | `/me` | any logged-in user |
| POST | `/register` | Public |
| POST | `/users/{id}/approve` | ADMIN |
| POST | `/tenant/join-code` | ADMIN |
| PATCH | `/tenant/logo` | ADMIN |
| GET | `/reports/visitors` | ADMIN |
| GET | `/reports/bills` | ADMIN,ACCOUNTANT |
| GET | `/health` | Public |

## Web routes
`/`, `/accounts`, `/admin`, `/facility`, `/forgot`, `/guard`, `/login`, `/reset`, `/resident`, `/society`

## Flutter routes
`/`, `/accounts`, `/bills`, `/change-password`, `/complaints`, `/facilities`, `/facility`, `/guard`, `/guard/parcels`, `/guests`, `/home`, `/household`, `/login`, `/manage`, `/notices`, `/parcels`, `/resident`

## Known gaps / next steps
- Not run end to end by the author: first job is `docker compose up --build` and the checklist in `QUICKSTART.md`.
- `prisma db push` on start is fine for a first launch; switch to `prisma migrate` before real data.
- Add automated tests (none yet), especially for tenant isolation, billing and webhooks.
- Firebase push needs the project files described in `README.md`; web refresh token should move to an HttpOnly cookie on one parent domain.
- Receipts show the AwasConnect logo, not the society's own. Super Admin has no mobile screen. Society subscription is payment-link based, not auto-debit.
