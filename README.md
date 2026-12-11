# NABD | نَبْض

A global, multi-tenant healthcare platform: one shared backend, a patient/doctor/organization web portal, a marketing website, and a separate mobile app.

> **Status: early development (not production-ready).**
> The database, authentication API, and public application/booking APIs are real and tested. Most portal screens currently render clearly-labeled demo data and are not yet wired to the API. The mobile app is a scaffold with no screens yet. Payments, external AI, secure file storage, email and SMS are **disabled by design**.

## Repository layout

```
apps/
  web/        Next.js website + patient, doctor, organization and admin portals
  mobile/     Expo Router mobile app (scaffold)
services/
  api/        Next.js API-only backend (port 4000)
packages/
  db/         Prisma schema, migrations and seed
  auth/       Sessions, password hashing, RBAC and tenant context
  core/       Domain services (listings, booking, slots, audit)
  contracts/  Zod validation schemas shared by web and API
  design-tokens/
  ui-web/
  ui-mobile/
  config/
brand/        NABD logo source and derivatives
scripts/      Database diagnostics and brand processing
```

## What actually works

- **Database** — PostgreSQL (Supabase) with a 56-model multi-tenant schema. Initial migrations are applied and the demo seed runs successfully.
- **API** — 17 route modules, including:
  - `GET /api/v1/health` — service and database health
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
  - `POST /api/v1/auth/register/patient`
  - `POST /api/v1/public/applications/organization`, `.../doctor`
  - `GET /api/v1/public/organizations`, `GET /api/v1/public/organizations/[slug]`
  - `GET /api/v1/public/doctors`, `GET /api/v1/public/doctors/[id]`
  - `GET /api/v1/public/appointments/slots`
  - `GET/POST /api/v1/appointments`, `POST /api/v1/appointments/[id]/cancel`
  - `GET/PATCH /api/v1/me`
  - `GET /api/v1/notifications`, `POST /api/v1/notifications/read-all`
- **Web** — 50 pages: marketing site (Arabic RTL default + English LTR), legal pages, application forms, login/registration, and patient, doctor, organization and admin portal interfaces.
- **Security foundations** — argon2 password hashing, signed HTTP-only session cookies, RBAC roles/permissions, tenant-scoped queries, audit logging, input validation with Zod, and basic per-process rate limiting.

Verified locally:

- `GET /api/v1/health` → `ok`, database `up`
- Demo login → `200` with a session
- `GET /api/v1/appointments` → returns the seeded patient's appointments

## What is still demo or missing

- Portal dashboards, queues, reports, finance and settings screens use static demo data. They are **UI previews**, not live records.
- Booking flow UI is not yet connected to the slots/appointment API.
- Mobile app has configuration, theme and demo fixtures only — **zero screens**.
- No automated tests, CI pipeline, production deployment or observability.
- No secure file uploads until a server-side storage key is configured.
- No external AI, payments, telemedicine, email, SMS or push notifications.
- No real patient data is included. All demo people and organizations are fictional.

## Local setup

Requirements: Node.js 22+, npm, and a PostgreSQL/Supabase database.

```bash
cp .env.example .env.local   # fill in database, auth secret and Supabase values
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev                  # API on :4000 and web on :3000
```

Useful commands:

```bash
npm run dev:web
npm run dev:api
npm run dev:mobile
npm run typecheck
npm run build
npm run db:studio
```

### Demo accounts (fictional, development only)

| Role | Email | Password |
| --- | --- | --- |
| Patient | `amal@nabd.demo` | `NabdDemo!2026` |
| Doctor | `sara@nabd.demo` | `NabdDemo!2026` |
| Organization owner | `owner@nabd.demo` | `NabdDemo!2026` |
| Platform admin | `admin@nabd.demo` | `NabdDemo!2026` |

## Environment and security

- `.env.local` is git-ignored. **No secrets are committed.**
- Runtime database connections use the Supabase transaction pooler (`6543`); migrations use the session pooler (`5432`).
- `NABD_STORAGE_PROVIDER`, `NABD_FEATURE_AI`, `NABD_PAYMENT_PROVIDER`, email and SMS default to disabled.
- Demo credentials must never be reused in production.
- Rate limiting is in-process only; a distributed limiter is required before horizontal scaling.

## Next milestones

1. Build the mobile app screens (patient-first) against the shared API.
2. Replace demo portal data with authenticated API queries, starting with patient appointments and organization queues.
3. Add secure file storage, consent enforcement and clinical record workflows.
4. Add integration tests, CI, and staging/production deployment configuration.
5. Complete Arabic/English content review and accessibility audit.

## License

Private and proprietary. All rights reserved.
