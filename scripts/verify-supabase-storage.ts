/**
 * Supabase Storage verification (no patient data, no secrets printed).
 *
 * This script has two layers:
 *
 * 1. Always-run database/catalog verification (no server secret required):
 *    - `storage.buckets` inventory and flags from the live PostgreSQL database;
 *    - expected bucket names, private/public visibility, size limits, and
 *      raster-only MIME list for `public-media`;
 *    - `storage.objects` RLS enabled and no broad anon/authenticated policies;
 *    - the `FileObject` Prisma model accepts a valid private document row inside
 *      a transaction that is always rolled back (nothing persisted).
 *
 * 2. Live Storage API verification (requires `NABD_STORAGE_PROVIDER=supabase`,
 *    `NABD_SUPABASE_URL`, and the server-only `NABD_SUPABASE_SECRET_KEY`):
 *    - bucket API list;
 *    - private upload, HEAD metadata, download, SHA-256 equality, short-lived
 *      signed URL download;
 *    - denial of unauthenticated public-object, publishable-key download/sign,
 *      and publishable-key upload attempts;
 *    - allowlist and path-traversal rejection before any network request;
 *    - delete and post-delete existence check.
 *
 * When the server-only secret key is missing or the provider is disabled, the
 * script records those checks as skipped with an explicit reason, still runs
 * the database checks, and exits non-zero because live round-trip behaviour was
 * not verified.
 *
 * Output: docs/clinical-knowledge/supabase-storage-verification.json
 *
 * Usage: npm run clinical:storage:verify
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  StorageProviderError,
  createShortLivedSignedDownloadUrl,
  deleteStorageObject,
  downloadStorageObjectBytes,
  getStorageObjectInfo,
  storageObjectExists,
  uploadStorageObject,
} from '../services/api/src/lib/storage/supabase-rest-core';
import type { StorageBucket } from '../services/api/src/lib/storage/validation';

type Check = { name: string; ok: boolean; detail: Record<string, unknown> };
type DbBucketRow = {
  name: string;
  public: boolean;
  file_size_limit: number | string | bigint | null;
  allowed_mime_types: string[] | null;
};

const EXPECTED_BUCKETS: Record<string, { public: boolean; maxBytes: number; rasterOnly?: boolean }> = {
  'patient-documents': { public: false, maxBytes: 10 * 1024 * 1024 },
  'lab-reports': { public: false, maxBytes: 15 * 1024 * 1024 },
  'doctor-verification': { public: false, maxBytes: 10 * 1024 * 1024 },
  'organization-documents': { public: false, maxBytes: 10 * 1024 * 1024 },
  'public-media': { public: true, maxBytes: 5 * 1024 * 1024, rasterOnly: true },
};

// 1x1 transparent PNG — not patient data.
const PROBE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

function sha256(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function fetchJson(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  const text = await response.text().catch(() => '');
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { response, json, text };
}

function databaseUrlWithTimeouts() {
  const raw = process.env.NABD_DIRECT_URL?.trim() || process.env.NABD_DATABASE_URL?.trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (!parsed.searchParams.has('connect_timeout')) parsed.searchParams.set('connect_timeout', '30');
    if (!parsed.searchParams.has('pool_timeout')) parsed.searchParams.set('pool_timeout', '60');
    return parsed.toString();
  } catch {
    return raw;
  }
}

async function main() {
  const checks: Check[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];
  const record = (name: string, ok: boolean, detail: Record<string, unknown> = {}) => {
    checks.push({ name, ok, detail });
  };
  const skip = (name: string, reason: string) => {
    skipped.push({ name, reason });
  };

  const provider = (process.env.NABD_STORAGE_PROVIDER ?? '').trim().toLowerCase();
  const rawUrl = process.env.NABD_SUPABASE_URL?.trim() ?? '';
  const secretKey = process.env.NABD_SUPABASE_SECRET_KEY?.trim() ?? '';
  const publishableKey = process.env.NABD_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  let baseUrl: URL | null = null;
  if (rawUrl) {
    try {
      baseUrl = new URL(rawUrl);
    } catch {
      baseUrl = null;
    }
  }
  const liveApiConfigured = provider === 'supabase' && Boolean(baseUrl && secretKey);

  record('configuration.provider', provider === 'supabase', { provider });
  record('configuration.serverCredentials', Boolean(rawUrl && secretKey), {
    hasUrl: Boolean(rawUrl),
    hasSecretKey: Boolean(secretKey),
    publishableKeyPresent: Boolean(publishableKey),
  });
  record('configuration.urlShape', Boolean(baseUrl && baseUrl.protocol === 'https:'), {
    protocol: baseUrl?.protocol ?? null,
    host: baseUrl?.host ?? null,
  });

  let prisma: PrismaClient | null = null;
  const report: Record<string, unknown> = {
    generatedAt: new Date().toISOString(),
    probe: { bucket: 'patient-documents', sizeBytes: PROBE_PNG.length, containsPatientData: false },
    provider,
    baseHost: baseUrl?.host ?? null,
    liveApiConfigured,
    checks,
    skipped,
  };

  try {
    // Always-run database/catalog verification.
    const dbUrl = databaseUrlWithTimeouts();
    prisma = new PrismaClient({
      log: ['warn', 'error'],
      ...(dbUrl ? { datasources: { db: { url: dbUrl } } } : {}),
    });

    // 1) Bucket inventory and flags from the live database catalog.
    try {
      const bucketRows = await prisma.$queryRawUnsafe<DbBucketRow[]>(
        `select name, public, file_size_limit, allowed_mime_types
         from storage.buckets
         order by name`,
      );
      const bucketSummary = bucketRows.map((bucket) => ({
        name: bucket.name,
        public: bucket.public === true,
        fileSizeLimit: bucket.file_size_limit === null ? null : Number(bucket.file_size_limit),
        allowedMimeTypes: Array.isArray(bucket.allowed_mime_types) ? bucket.allowed_mime_types : null,
      }));
      report.buckets = bucketSummary;
      record('buckets.catalogInventory', bucketSummary.length > 0, { count: bucketSummary.length });
      for (const [name, expected] of Object.entries(EXPECTED_BUCKETS)) {
        const found = bucketSummary.find((bucket) => bucket.name === name);
        const isPublicOk = Boolean(found) && found!.public === expected.public;
        const limitOk = Boolean(found)
          && (found!.fileSizeLimit === null || Number(found!.fileSizeLimit) <= expected.maxBytes);
        record(`buckets.${name}`, Boolean(found) && isPublicOk && limitOk, {
          exists: Boolean(found),
          public: found?.public ?? null,
          expectedPublic: expected.public,
          fileSizeLimit: found?.fileSizeLimit ?? null,
          expectedMaxBytes: expected.maxBytes,
          allowedMimeTypes: found?.allowedMimeTypes ?? null,
        });
        if (expected.rasterOnly) {
          const mimes = found?.allowedMimeTypes;
          const rasterOk = Array.isArray(mimes) && mimes.length > 0
            && mimes.every((mime: string) => ['image/jpeg', 'image/png', 'image/webp'].includes(mime));
          record('buckets.public-media.rasterOnly', rasterOk, { allowedMimeTypes: mimes ?? null });
        }
      }
    } catch (error) {
      record('buckets.catalogInventory', false, {
        error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
      });
    }

    // 2) RLS catalog state (read-only).
    try {
      const rls = await prisma.$queryRawUnsafe<Array<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>>(
        `select c.relrowsecurity, c.relforcerowsecurity
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'storage' and c.relname = 'objects' limit 1`,
      );
      const policies = await prisma.$queryRawUnsafe<Array<{ policyname: string; cmd: string; roles: string }>>(
        `select policyname, cmd, array_to_string(roles, ',') as roles
         from pg_policies where schemaname = 'storage' and tablename = 'objects'`,
      );
      report.rls = {
        objectsRlsEnabled: rls[0]?.relrowsecurity ?? null,
        forceRowSecurity: rls[0]?.relforcerowsecurity ?? null,
        policyCount: policies.length,
        policies: policies.map((policy) => ({ name: policy.policyname, command: policy.cmd, roles: policy.roles })),
      };
      record('rls.objectsEnabled', rls[0]?.relrowsecurity === true, {
        enabled: rls[0]?.relrowsecurity ?? null,
        forceRowSecurity: rls[0]?.relforcerowsecurity ?? null,
      });
      record('rls.noBroadAnonPolicies', policies.every((policy) => !/anon|authenticated|public/i.test(policy.roles)), {
        policyCount: policies.length,
        policies: policies.map((policy) => `${policy.policyname}:${policy.cmd}:${policy.roles}`),
      });
    } catch (error) {
      record('rls.catalogQuery', false, { error: error instanceof Error ? error.message.slice(0, 300) : 'unknown' });
    }

    // 3) FileObject metadata model accepts a valid private document row; mandatory rollback.
    try {
      const before = await prisma.fileObject.count();
      const rollbackKey = `nabd/v1/private/storage-verify/${randomUUID()}.png`;
      let rolledBack = false;
      try {
        await prisma.$transaction(
          async (tx) => {
            await tx.fileObject.create({
              data: {
                ownerType: 'storage-verification-probe',
                ownerId: null,
                uploaderId: null,
                bucket: 'patient-documents',
                storageKey: rollbackKey,
                fileName: 'verification-probe.png',
                mimeType: 'image/png',
                sizeBytes: PROBE_PNG.length,
                checksum: sha256(PROBE_PNG),
                status: 'PENDING',
                isPublic: false,
              },
              select: { id: true },
            });
            throw new Error('__NABD_VERIFY_ROLLBACK__');
          },
          { timeout: 20_000 },
        );
      } catch (error) {
        rolledBack = error instanceof Error && error.message === '__NABD_VERIFY_ROLLBACK__';
        if (!rolledBack) throw error;
      }
      const after = await prisma.fileObject.count();
      record('fileObject.modelWriteRolledBack', rolledBack && after === before, {
        rolledBack,
        countBefore: before,
        countAfter: after,
      });
    } catch (error) {
      record('fileObject.modelWriteRolledBack', false, {
        error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
      });
    }

    // 4) Live Storage API verification, only when fully configured server-side.
    const liveCheckNames = [
      'buckets.apiList',
      'object.upload',
      'object.headInfo',
      'object.download',
      'object.signedUrlDownload',
      'access.privateBucketPublicUrlDenied',
      'access.publishableKeyDownloadDenied',
      'access.publishableKeySignDenied',
      'access.publishableKeyUploadDenied',
      'access.allowlistRejectsUnknownBucket',
      'access.keyRejectsTraversal',
      'object.delete',
    ];
    if (!liveApiConfigured) {
      const reason = provider !== 'supabase'
        ? `NABD_STORAGE_PROVIDER is "${provider || 'unset'}" (provider disabled); server-only key is not active.`
        : (!baseUrl
          ? 'NABD_SUPABASE_URL is missing or invalid.'
          : 'NABD_SUPABASE_SECRET_KEY is empty; server-only credential is required for live Storage API verification.');
      for (const name of liveCheckNames) skip(name, reason);
      report.liveVerificationBlockedReason = reason;
    } else {
      // 4a) Bucket API list (confirms the server key and API reachability).
      const bucketsResult = await fetchJson(new URL('/storage/v1/bucket', baseUrl!).toString(), {
        method: 'GET',
        headers: { apikey: secretKey, authorization: `Bearer ${secretKey}` },
      });
      const apiBuckets = Array.isArray(bucketsResult.json) ? (bucketsResult.json as any[]) : [];
      record('buckets.apiList', bucketsResult.response.ok && apiBuckets.length > 0, {
        status: bucketsResult.response.status,
        count: apiBuckets.length,
      });

      // 4b) Private object round-trip: upload -> info -> download -> signed URL -> delete.
      const bucket: StorageBucket = 'patient-documents';
      const key = `nabd/v1/private/storage-verify/${randomUUID()}.png`;
      const expectedHash = sha256(PROBE_PNG);
      let objectUploaded = false;
      try {
        await uploadStorageObject({ bucket, key, bytes: PROBE_PNG, mimeType: 'image/png' });
        objectUploaded = true;
        record('object.upload', true, { bucket, keyLength: key.length, sizeBytes: PROBE_PNG.length });

        const info = await getStorageObjectInfo({ bucket, key });
        record('object.headInfo', info.sizeBytes === PROBE_PNG.length, {
          sizeBytes: info.sizeBytes,
          expectedSizeBytes: PROBE_PNG.length,
          mimeType: info.mimeType,
          hasEtag: Boolean(info.etag),
        });

        const downloaded = await downloadStorageObjectBytes({ bucket, key });
        record('object.download', Buffer.from(downloaded).equals(PROBE_PNG), {
          sizeBytes: downloaded.byteLength,
          sha256Matches: sha256(downloaded) === expectedHash,
        });

        const signedUrl = await createShortLivedSignedDownloadUrl({ bucket, key, expiresInSeconds: 60 });
        const signedFetch = await fetch(signedUrl, { signal: AbortSignal.timeout(30_000), cache: 'no-store' });
        const signedBytes = new Uint8Array(await signedFetch.arrayBuffer());
        record('object.signedUrlDownload', signedFetch.ok && Buffer.from(signedBytes).equals(PROBE_PNG), {
          status: signedFetch.status,
          sameOrigin: new URL(signedUrl).origin === baseUrl!.origin,
          sha256Matches: sha256(signedBytes) === expectedHash,
        });

        // 4c) Access-control denials.
        const encodedKey = key.split('/').map(encodeURIComponent).join('/');
        const publicPath = new URL(`/storage/v1/object/public/${bucket}/${encodedKey}`, baseUrl!).toString();
        const publicNoAuth = await fetch(publicPath, { signal: AbortSignal.timeout(30_000) });
        await publicNoAuth.arrayBuffer().catch(() => undefined);
        record('access.privateBucketPublicUrlDenied', !publicNoAuth.ok, { status: publicNoAuth.status });

        if (publishableKey) {
          const authHeaders = { apikey: publishableKey, authorization: `Bearer ${publishableKey}` };
          const anonDownload = await fetch(
            new URL(`/storage/v1/object/authenticated/${bucket}/${encodedKey}`, baseUrl!),
            { method: 'GET', headers: authHeaders, signal: AbortSignal.timeout(30_000) },
          );
          await anonDownload.arrayBuffer().catch(() => undefined);
          record('access.publishableKeyDownloadDenied', !anonDownload.ok, { status: anonDownload.status });

          const signAttempt = await fetch(
            new URL(`/storage/v1/object/sign/${bucket}/${encodedKey}`, baseUrl!),
            {
              method: 'POST',
              headers: { ...authHeaders, 'content-type': 'application/json' },
              body: JSON.stringify({ expiresIn: 60 }),
              signal: AbortSignal.timeout(30_000),
            },
          );
          await signAttempt.arrayBuffer().catch(() => undefined);
          record('access.publishableKeySignDenied', !signAttempt.ok, { status: signAttempt.status });

          const rogueKey = `nabd/v1/private/storage-verify/${randomUUID()}.png`;
          const anonUpload = await fetch(
            new URL(`/storage/v1/object/${bucket}/${rogueKey.split('/').map(encodeURIComponent).join('/')}`, baseUrl!),
            {
              method: 'POST',
              headers: { ...authHeaders, 'content-type': 'image/png', 'x-upsert': 'false' },
              body: Buffer.from(PROBE_PNG),
              signal: AbortSignal.timeout(30_000),
            },
          );
          await anonUpload.arrayBuffer().catch(() => undefined);
          record('access.publishableKeyUploadDenied', !anonUpload.ok, { status: anonUpload.status });
          if (anonUpload.ok) {
            // Clean up if the project is misconfigured so no rogue object remains.
            await deleteStorageObject({ bucket, key: rogueKey }).catch(() => undefined);
          }
        } else {
          record('access.publishableKeyDownloadDenied', false, { reason: 'NABD_SUPABASE_PUBLISHABLE_KEY not configured for denial probe' });
          record('access.publishableKeySignDenied', false, { reason: 'NABD_SUPABASE_PUBLISHABLE_KEY not configured for denial probe' });
          record('access.publishableKeyUploadDenied', false, { reason: 'NABD_SUPABASE_PUBLISHABLE_KEY not configured for denial probe' });
        }

        // 4d) Invalid bucket/key must be rejected before any request reaches Storage.
        let badBucketRejected = false;
        try {
          await uploadStorageObject({ bucket: 'not-allowed' as StorageBucket, key: 'a/b.png', bytes: PROBE_PNG, mimeType: 'image/png' });
        } catch (error) {
          badBucketRejected = error instanceof StorageProviderError && error.code === 'STORAGE_BUCKET_NOT_ALLOWED';
        }
        record('access.allowlistRejectsUnknownBucket', badBucketRejected, {});

        let traversalRejected = false;
        try {
          await uploadStorageObject({ bucket, key: 'nabd/../escape.png', bytes: PROBE_PNG, mimeType: 'image/png' });
        } catch (error) {
          traversalRejected = error instanceof StorageProviderError && error.code === 'STORAGE_KEY_INVALID';
        }
        record('access.keyRejectsTraversal', traversalRejected, {});
      } finally {
        if (objectUploaded) {
          try {
            await deleteStorageObject({ bucket, key });
            const existsAfterDelete = await storageObjectExists({ bucket, key });
            record('object.delete', !existsAfterDelete, { existsAfterDelete });
          } catch (error) {
            record('object.delete', false, { error: error instanceof Error ? error.message.slice(0, 200) : 'unknown' });
          }
        } else if (!checks.some((check) => check.name === 'object.delete')) {
          record('object.delete', false, { reason: 'probe object was never uploaded; delete could not be verified' });
        }
      }
    }
  } finally {
    if (prisma) await prisma.$disconnect();
  }

  // Never include raw provider responses or keys in the report.
  const failed = checks.filter((check) => !check.ok);
  const summary = {
    ...report,
    ok: failed.length === 0 && skipped.length === 0,
    liveRoundTripVerified: checks.some((check) => check.name === 'object.delete' && check.ok),
    summary: {
      total: checks.length,
      passed: checks.length - failed.length,
      failed: failed.length,
      skipped: skipped.length,
      failedChecks: failed.map((check) => check.name),
      skippedChecks: skipped.map((item) => item.name),
    },
  };
  const outDir = path.resolve(import.meta.dirname, '..', 'docs', 'clinical-knowledge');
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'supabase-storage-verification.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log(JSON.stringify(summary.summary, null, 2));
  if (!summary.ok) {
    console.log('Failed checks:', failed.map((check) => `${check.name} ${JSON.stringify(check.detail)}`).join('\n'));
    if (skipped.length) console.log('Skipped checks:', skipped.map((item) => `${item.name} (${item.reason})`).join('\n'));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Storage verification failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
