# Secure Supabase Storage

NABD keeps authentication, authorization, consent, and file metadata in the existing NABD API and Prisma database. The API is the only writer and private-file reader. Browser and mobile clients must use NABD routes; they must not receive a Supabase secret key or choose a bucket, object key, owner, or visibility.

## Buckets and limits

Create these buckets in the existing Supabase project before enabling the provider. The API has a fixed allowlist and does not accept bucket names from clients.

| Bucket | Visibility | API size cap | Allowed content |
| --- | --- | ---: | --- |
| `patient-documents` | Private | 10 MiB storage policy; 3,500,000 bytes API default | PDF, JPEG, PNG, WebP, plain text, CSV, Markdown, JSON, XML, DOC, DOCX |
| `lab-reports` | Private | 15 MiB storage policy; 3,500,000 bytes API default | Same clinical-document types |
| `doctor-verification` | Private | 10 MiB storage policy; 3,500,000 bytes API default | PDF, JPEG, PNG, WebP, plain text, DOC, DOCX |
| `organization-documents` | Private | 10 MiB storage policy; 3,500,000 bytes API default | PDF, JPEG, PNG, WebP, plain text, DOC, DOCX |
| `public-media` | Public | 5 MiB storage policy; 3,500,000 bytes API default | JPEG, PNG, WebP only |

Set matching or stricter limits and MIME allowlists in Supabase as defense in depth. Do not place patient or verification documents in `public-media`. The public bucket is intentionally readable without authentication; writes still go through the super-admin-only NABD endpoint.

## Deployment request limits

The API defaults to a 3,500,000-byte file cap so the file plus multipart framing stays below Vercel Functions’ default 4.5 MB request-body limit. This transport cap applies even when a bucket’s Storage policy allows a larger object. `NABD_STORAGE_MAX_UPLOAD_BYTES` can be raised up to each bucket’s policy limit, but on Vercel that requires the larger request-body feature and matching function configuration. Vercel documents a 20 MiB public beta for eligible Pro/Enterprise Node.js projects with Fluid Compute, Performance (4 GB) memory, and `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1`. Review current [function limits](https://vercel.com/docs/functions/limitations) and the [20 MiB rollout requirements](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib) before changing this value.

## Server configuration

Set the following variables in the trusted runtime that runs `services/api`:

```env
NABD_STORAGE_PROVIDER=supabase
NABD_SUPABASE_URL=https://<project-ref>.supabase.co
NABD_SUPABASE_SECRET_KEY=<server-only-secret>
NABD_STORAGE_MAX_UPLOAD_BYTES=3500000
```

Keep `NABD_SUPABASE_SECRET_KEY` out of `NEXT_PUBLIC_*`, mobile bundles, source control, client logs, and the web-only runtime. `NABD_SUPABASE_PUBLISHABLE_KEY` is not used by the private file API. Leaving the provider at `disabled` keeps file uploads unavailable; it does not fall back to creating new database BLOBs.

## Access model

- The API verifies the NABD session and re-checks that the user account is active.
- Object keys are random server-generated values. The bucket, owner, organization, visibility, and authorization scope are derived or checked by the API.
- Patient documents are readable by the owner. Cross-organization access requires an active, unexpired NABD consent with a matching scope and the receiving organization’s clinical permission.
- Lab-order reports are limited to the patient on that order, the assigned active doctor, or an appropriately permissioned lab organization; cross-organization clinical reads also require matching consent.
- Doctor and organization verification documents are restricted to their owner or authorized platform reviewers.
- `/api/v1/files/:id` checks authorization and streams the object through the NABD API. It forces attachment download, sets `private, no-store`, `X-Content-Type-Options: nosniff`, a restrictive content security policy, and `Referrer-Policy: no-referrer`. It does not expose a storage URL or bearer token to the client.
- Public media is served only by `/api/v1/public/media/:id`, after checking that the metadata record is ready, public, and an allowed raster image.
- Upload and download/delete actions write audit events. Uploads are size bounded, MIME allowlisted, signature checked where applicable, and rate limited per process.

The Supabase secret key bypasses Storage RLS. That is why all private Storage calls stay in the API, and why backend ownership/permission checks remain mandatory. The supplied `docs/supabase-storage-rls.sql` checks existing bucket visibility and adds restrictive policies against direct `anon`/`authenticated` access. Review it against project policies and run it manually in a non-production project first; this repository does not execute it.

## Database migration and legacy message attachments

The Prisma migration is additive: it links `MessageAttachment` to `FileObject`, makes the old `data` column nullable, and retains existing bytes. Apply the migration in development or staging through the normal Prisma workflow before using the new relationship. No database migration was applied as part of this code change.

New message attachments require `NABD_STORAGE_PROVIDER=supabase`. Existing message attachments can still be read while their bytes remain in the database. The migration utility uses pages of 20, retries transient failures, checks byte length and SHA-256 against a downloaded object, and clears the old database bytes only in the same database transaction that marks the verified file `READY`.

Start with a read-only inventory:

```powershell
npm run storage:migrate:dry-run
```

After configuring Supabase and reviewing the dry-run output, an authorized operator can opt into migration explicitly:

```powershell
$env:NABD_STORAGE_MIGRATION_CONFIRM = 'YES'
npm run storage:migrate:apply
Remove-Item Env:NABD_STORAGE_MIGRATION_CONFIRM
```

The apply flag alone is not enough: the script also requires `NABD_STORAGE_PROVIDER=supabase` and `NABD_STORAGE_MIGRATION_CONFIRM=YES`. Failed or mismatched files keep their source bytes and are reported for follow-up. Do not run apply against production without a backup, a reviewed staging run, and an approved maintenance plan.

## Current limitations

- There is no malware-scanning or quarantine-release workflow yet. Signature and MIME checks do not replace antivirus scanning; uploaded clinical files must still be reviewed by the receiving clinician.
- The API buffers an upload up to its configured cap before sending it to Storage. Large DICOM studies, resumable uploads, and chunked streaming are not implemented.
- Authorization is checked when each private download request starts. A stream already in progress cannot be recalled after consent is revoked; subsequent requests are checked again.
- Rate limiting is process-local. Multi-instance production deployments need a shared limiter such as Redis or an edge limit.
- API-level validation does not make this a clinical document parser; file contents are stored and delivered, not interpreted.
- Bucket creation, bucket settings, RLS application, runtime secrets, database migration, and legacy-byte migration are operator actions and have not been performed here.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET/POST /api/v1/me/documents` | List/upload a patient’s own documents and lab reports |
| `GET/POST /api/v1/doctor/verification/documents` | Doctor verification documents |
| `GET/POST /api/v1/org/verification/documents` | Organization verification documents; exact organization permission required |
| `GET/POST /api/v1/org/lab-orders/:id/reports` | Reports attached to a lab order |
| `POST /api/v1/admin/media` | Super-admin public raster-media upload |
| `GET /api/v1/public/media/:id` | Public raster-media delivery |
| `GET/DELETE /api/v1/files/:id` | Authorized private download and deletion |
| `POST /api/v1/conversations/:id/messages` | Text plus optional private message attachment |
| `GET /api/v1/message-attachments/:id` | Authorized legacy or Supabase-backed message attachment |

Run local validation with:

```powershell
npm run test:storage
npm run typecheck
```
