# NABD | نَبْض

A global, multi-tenant healthcare platform: one shared backend, a patient/doctor/organization web portal, a marketing website, and a separate mobile app.

> **Status: active product development.**
> Authentication, RBAC, appointment workflows, patient/doctor/organization/admin portals, consents, referrals, labs, imaging, inventory, medication reminders, manual invoicing, and audit logs use PostgreSQL. Seed records are fictional. Secure Supabase Storage integration is implemented in the API, but the provider remains disabled until its buckets and runtime secrets are configured. Before handling real patient information, complete production privacy, security, storage-scanning, notification, and operational readiness work. Payments, email, SMS, and push delivery are not enabled; telemedicine video is not implemented. External AI is optional and runs only when configured.

## Repository layout

```
apps/
  web/        Next.js website + patient, doctor, organization and admin portals
  mobile/     Expo Router patient app (Android/iOS)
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

- **Database** — PostgreSQL (Supabase) with a 63-model multi-tenant schema. Six migrations are applied, and the seed provisions fictional named workspace accounts.
- **API** — 55 route modules, including:
  - `GET /api/v1/health` — service and database health
  - `POST /api/v1/ai/chat`, `GET /api/v1/ai/status` — role-aware read-only assistant
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
  - `POST /api/v1/auth/register/patient`
  - `POST /api/v1/public/applications/organization`, `.../doctor`
  - `GET /api/v1/public/organizations`, `GET /api/v1/public/organizations/[slug]`
  - `GET /api/v1/public/doctors`, `GET /api/v1/public/doctors/[id]`
  - `GET /api/v1/public/appointments/slots`
  - `GET/POST /api/v1/appointments`, `POST /api/v1/appointments/[id]/cancel`
  - `GET/PATCH /api/v1/me`
  - `GET /api/v1/notifications`, `POST /api/v1/notifications/read-all`
  - Secure storage routes for patient documents, doctor/organization verification, lab reports, public media, and authorized private downloads; see [storage setup and limitations](docs/supabase-storage.md).
- **Web** — marketing site (Arabic RTL default + English LTR), legal pages, application forms, login/registration, and database-backed patient, doctor, organization and admin portals, plus a floating bilingual assistant on the public site and every portal.
- **Clinical workflows** — consent-gated cross-organization chart sharing, medical referrals, lab orders/results, imaging orders/reports, inventory and stock movements, medication reminders and dose logs, printable patient records, and manual invoices/payments.
- **AI assistant** — role-scoped, read-only answers grounded in live Prisma data for public, patient, doctor, organization and admin surfaces. Uses Groq when `NABD_AI_API_KEY` is configured; otherwise falls back to deterministic grounded answers. Every exchange is written to the audit log. The assistant never books, cancels, signs, pays or changes records.
- **Security foundations** — bcrypt password hashing, signed HTTP-only session cookies, RBAC roles/permissions, tenant-scoped queries, audit logging, input validation with Zod, and basic per-process rate limiting.
- **Mobile** — Expo Router patient app with secure session storage, live booking, appointments, records, medications, messaging, and profile screens. Build profiles and branded icon/splash assets are included; store signing still needs the owner's Expo, Apple, and Google accounts.

Verified against the deployed workspace:

- `GET /api/v1/health` → `ok`, database `up`
- Named workspace login → `200` with a session
- `/admin`, `/org`, `/doctor` and `/patient` portals → `200` for their permitted roles
- `/admin/users`, `/org/inventory` and `/patient/waitlist` → `200` after applying all migrations

## What is still missing

- **Telemedicine video** — booking type exists, but there is no video provider or meeting room.
- **Online payments** — finance is manual invoices and recorded payments; no gateway, refunds or automatic reconciliation.
- **Storage operations** — upload/download APIs and consent checks are implemented, but buckets, RLS policies, runtime secrets, schema migration, and old-attachment migration still require operator setup. Malware scanning and large DICOM/resumable uploads are not implemented.
- **Email, SMS and push delivery** — only in-app notifications are written.
- **Mobile push delivery** — the app can display live records and log doses, but server push notifications and local medication alarms are not implemented.
- **Interoperability** — no FHIR/HL7, lab-device or national health-record integration.
- **Insurance, pharmacy dispensing and inpatient/bed management** — not implemented.
- **MFA and distributed rate limiting** — not implemented; rate limiting is per process.
- **Automated tests, CI and observability** — storage validation tests exist; broader workflow coverage, CI enforcement, and observability remain to be built.
- **Report exports** — reports are on-screen only; no PDF/Excel export.
- **External AI** — optional. With no key, the assistant stays in grounded mode until `NABD_AI_PHI_ALLOWED=true` is deliberately set for fictional demo data or after a privacy review.
- No real patient data is included in the seed. All seeded people and organizations are fictional.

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

### Workspace accounts (fictional rows, development only)

The old shared `@nabd.demo` password has been removed. Seeding now creates named
`@nabd.test` users and derives a unique password for each one from
`NABD_WORKSPACE_PASSWORD_SEED`. Run `npm run db:provision` to print the current
emails, roles, and passwords for this workspace.

| Role | Email |
| --- | --- |
| Platform admin | `admin@nabd.test` |
| Platform compliance | `compliance@nabd.test` |
| Platform support | `support@nabd.test` |
| Organization owner | `owner@nabd.test` |
| Organization manager | `manager@nabd.test` |
| Doctor | `doctor@nabd.test` |
| Nurse | `nurse@nabd.test` |
| Receptionist | `reception@nabd.test` |
| Accountant | `finance@nabd.test` |
| Patient | `patient@nabd.test` |
| Doctor pending verification | `pending.doctor@nabd.test` |

These are still fictional test rows on a demo database. They demonstrate real
role guards and database-backed workflows, not real patient care.

## Environment and security

- `.env.local` is git-ignored. **No secrets are committed.**
- Runtime database connections use the Supabase transaction pooler (`6543`); migrations use the session pooler (`5432`).
- Set a pool that matches the workload, for example `?pgbouncer=true&connection_limit=5&pool_timeout=20&sslmode=require`. A limit of `1` serializes the assistant's multi-query context and can hit pool timeouts.
- `NABD_STORAGE_PROVIDER`, `NABD_PAYMENT_PROVIDER`, email and SMS default to disabled. `NABD_FEATURE_AI` defaults to disabled until a key and privacy decision are in place.
- `NABD_AI_PHI_ALLOWED=true` sends portal context to the external provider. Use it only with fictional demo data or after a privacy/DPA review. When false, portal assistants use deterministic grounded answers over the same live data.
- Workspace credentials must never be reused in production.
- Rate limiting is in-process only; a distributed limiter is required before horizontal scaling.

## Deployment on Vercel

Two topologies work with this repository:

1. **One project with two services (recommended).** Import the repository root and keep the root `vercel.json`. Vercel creates `web` and `api` services, routes `/api/*` to the API service before the catch-all web rewrite, and injects the `NABD_API_URL` binding at runtime.
2. **Two separate projects.** Import the same repository twice: one project with Root Directory `apps/web`, another with Root Directory `services/api`. Set `NABD_API_URL` in the **web** project to the API origin (for example `https://nabd-api-delta.vercel.app`). The web app includes a same-origin `/api/*` proxy, so cookies and browser calls keep working without CORS.

In either topology, configure `NABD_DATABASE_URL` and the exact same `NABD_AUTH_SECRET` in both the web and API runtimes. The web server reads the shared session table and verifies the API-issued session token during portal navigation. If either value is missing or the auth secrets differ, sign-in may succeed but portal navigation will fail.

Notes:

- The API is API-only: its deployment root returns a small JSON service document with links to `/api/v1/health` and `/api/v1/ai/status`; it has no web UI.
- When using two projects, both projects need the database and matching auth secret; the web also needs `NABD_API_URL`, and the API needs its own AI settings if AI is enabled. Do not set `NABD_API_URL` manually in the single-project services topology; the binding injects it.
- Place API functions close to the database region. This project's Supabase host is in `ap-northeast-1`, so `hnd1` (Tokyo) minimizes latency. The root `vercel.json` pins both services to `hnd1`; keep that region aligned with the database.
- AI in production: set `NABD_FEATURE_AI=true`, `NABD_AI_PROVIDER=groq`, `NABD_AI_API_KEY`, and `NABD_AI_MODEL=openai/gpt-oss-120b` on the **API** project. Keep `NABD_AI_PHI_ALLOWED=false` unless the data is fictional or reviewed for external processing.
- After changing environment variables, redeploy both projects so the running functions load them.

## Next milestones

1. Build the mobile app screens (patient-first) against the shared API.
2. Configure secure storage in staging, apply the reviewed schema/RLS changes, then run the controlled legacy-attachment migration.
3. Add a real payment gateway and automated reconciliation.
4. Add telemedicine video rooms and calendar sync.
5. Add email/SMS/push delivery and FHIR/HL7 interoperability.
6. Expand automated tests, CI, observability, MFA and distributed rate limiting.
7. Complete Arabic/English content review and accessibility audit.

## License

Private and proprietary. All rights reserved.
