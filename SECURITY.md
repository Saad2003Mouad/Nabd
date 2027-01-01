# Security Policy & Posture — NABD

NABD is an active-development, multi-tenant healthcare platform. It must **not** be used with real patient data until the remaining clinical, storage, privacy, and security readiness items are completed.

- Detailed internal security & observability review (Arabic): [`docs/security/security-and-observability-review.md`](docs/security/security-and-observability-review.md)
- RBAC model (Arabic): [`docs/rbac/roles-and-permissions.md`](docs/rbac/roles-and-permissions.md)
- Route/API permission matrix: [`docs/rbac/route-matrix.md`](docs/rbac/route-matrix.md)
- Migration runbook (additive only, no reset/push): [`docs/rbac/migration-runbook.md`](docs/rbac/migration-runbook.md)

## Reporting

Report suspected vulnerabilities privately to the repository owner. Do not open a public issue containing patient data, credentials, or exploit details.

## Key safeguards implemented

- Database-backed sessions with HMAC signatures, `httpOnly` + `SameSite=Lax` cookies (secure in production), bcrypt password hashing (cost 12), TOTP MFA.
- Server-side RBAC with DB-only runtime grants, scope separation (`PLATFORM` / `ORGANIZATION` / `CLINICAL`), `DENY` precedence, delegation ceilings, self-escalation and last-owner/last-permission-admin protections.
- Distributed rate limiting (Upstash Redis → PostgreSQL → bounded memory fallback) with fail-closed policies on login, MFA, registration, public onboarding, emergency access, and invite acceptance.
- Security headers on web and API; `no-store` on private API responses; structured logs with automatic redaction of credentials and patient identifiers.
- AI PHI default-deny requiring explicit `AiPhiConsent`; clinical calculators and knowledge rules fail closed until human-approved.

## Known gaps (honest status)

- The two additive migrations (`20261230120000_health_article_images_and_metadata`, `20261230130000_rbac_permissions_staff_invites`) were applied to the live database on 2027-01-01 via `prisma migrate deploy` and verified (`prisma migrate status` reports "Database schema is up to date").
- No enforced Content-Security-Policy yet.
- No external penetration test, distributed load test, or central log/alerting integration has been performed.
- Supabase Storage live upload remains unverified because the storage provider is disabled locally.
