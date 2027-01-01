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

- **Database** — PostgreSQL (Supabase) multi-tenant schema with **21** incremental additive Prisma migrations, **19 applied** and **2 pending** (`20261230120000_health_article_images_and_metadata`, `20261230130000_rbac_permissions_staff_invites` — see [`docs/rbac/migration-runbook.md`](docs/rbac/migration-runbook.md); never use `migrate reset`/`db push`/`migrate dev`). Applied foundations include `RateLimitBucket`, `UserMfaFactor`, `AiPhiConsent`, `ClinicalReviewerCredential`, `OutboxEvent`, `IdempotencyKey`, and GIN Full-Text Search on `ClinicalSourceDocumentSection`.
- **RBAC & security** — DB-only runtime grants across platform/organization/clinical scopes with `DENY` precedence, delegation ceilings, staff invites, last-owner protections, rate limiting, and redacted structured logs. See [`docs/rbac/roles-and-permissions.md`](docs/rbac/roles-and-permissions.md), [`docs/rbac/route-matrix.md`](docs/rbac/route-matrix.md), and [`docs/security/security-and-observability-review.md`](docs/security/security-and-observability-review.md).
- **API** — `@nabd/api` route modules covering auth & TOTP MFA (`/api/v1/auth/mfa`), RBAC & tenant isolation, appointments/waitlists/referrals, clinical intelligence & medication safety, calculators (`ClinicalCalculatorVersion`), medical reference FTS (`/api/v1/clinical/reference-library`), admin knowledge governance (`/api/v1/admin/knowledge/*`), bilingual PDF invoice rendering (`/api/v1/org/invoices/[id]/pdf`), and distributed rate-limit/idempotency/outbox infrastructure.
- **Security & distributed systems** — bcrypt hashing, HMAC HTTP-only sessions, TOTP MFA (`UserMfaFactor`), distributed Postgres/Redis rate limiting (`enforceRateLimit` with fail-closed auth/emergency policies), DB-backed `IdempotencyKey`, Groq & Supabase REST circuit breakers, server-side `AiPhiConsent`, mandatory `writeAudit`, and structured `x-request-id` health metrics (`/api/v1/health`).
- **Clinical & UI platforms** — Combo/product-aware medication safety engine, fail-closed lab numeric parser & trend charts (Recharts), TanStack Table patient lists, `/admin/knowledge` clinical review & credentialing console, `/doctor/reference-library`, and Playwright + `@axe-core/playwright` verification (`docs/design/agent-skills-and-tooling.md`).

Verified against the deployed workspace:

- `GET /api/v1/health` → `ok`, database `up`
- Named workspace login → `200` with a session
- `/admin`, `/org`, `/doctor` and `/patient` portals → `200` for their permitted roles
- `/admin/users`, `/org/inventory` and `/patient/waitlist` → `200` after applying all migrations

## What is still missing

- **Telemedicine video** — booking type exists, but there is no video provider or meeting room.
- **Online payments** — finance is manual invoices and recorded payments; no gateway, refunds or automatic reconciliation.
- **Clinical content & human approvals** — **0** approved medication interactions, safety rules, or published calculators exist in live Postgres until credentialed physicians/pharmacists review and approve them inside `/admin/knowledge`. `DDInter` and `WHO ATC/DDD` stay locked (`NON_COMMERCIAL`); 4 Yemen MOH PDFs await owner attestation/OCR (`43` pages marked `ocrNeeded=true`).
- **Storage operations** — validation and bucket policies exist, but `NABD_STORAGE_PROVIDER=disabled` until `NABD_SUPABASE_SECRET_KEY` is configured; malware scanning (`ClamAV`), large DICOM/resumable uploads, and external S3/R2 bucket keys require operator setup.
- **External delivery & gateways** — telemedicine video rooms, online payment gateway (`Moyasar`/cards), transactional Email/SMS providers, mobile FCM/APNs push alarms, optional external Redis (`NABD_REDIS_URL`), and database read-replicas/sharding (single-DB Supabase tier) remain pending external provisioning.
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
- Distributed rate limiting uses `RateLimitBucket` in PostgreSQL by default (`NABD_REDIS_URL` optional) with fail-closed behavior on auth and emergency endpoints.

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
