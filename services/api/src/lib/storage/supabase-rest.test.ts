import assert from 'node:assert/strict';
import test from 'node:test';
import { createShortLivedSignedDownloadUrl, StorageProviderError } from './supabase-rest-core';

const STORAGE_ENV_KEYS = ['NABD_STORAGE_PROVIDER', 'NABD_SUPABASE_URL', 'NABD_SUPABASE_SECRET_KEY'] as const;

async function withStorageEnvironment(run: () => Promise<void>) {
  const original = Object.fromEntries(STORAGE_ENV_KEYS.map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  process.env.NABD_STORAGE_PROVIDER = 'supabase';
  process.env.NABD_SUPABASE_URL = 'https://nabd-test.supabase.co';
  process.env.NABD_SUPABASE_SECRET_KEY = 'test-only-secret';
  try {
    await run();
  } finally {
    globalThis.fetch = previousFetch;
    for (const key of STORAGE_ENV_KEYS) {
      const value = original[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('creates a short-lived URL only from the configured Supabase origin', async () => {
  await withStorageEnvironment(async () => {
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestInit = init;
      return Response.json({ signedURL: '/storage/v1/object/sign/patient-documents/nabd/test.pdf?token=short-token' });
    }) as typeof fetch;

    const url = new URL(await createShortLivedSignedDownloadUrl({
      bucket: 'patient-documents',
      key: 'nabd/v1/private/ab/test.pdf',
      expiresInSeconds: 60,
    }));
    assert.equal(url.origin, 'https://nabd-test.supabase.co');
    assert.equal(url.searchParams.get('token'), 'short-token');
    assert.match(requestUrl, /\/storage\/v1\/object\/sign\/patient-documents\/nabd\/v1\/private\/ab\/test\.pdf$/);
    assert.equal(requestInit?.method, 'POST');
    assert.equal(new Headers(requestInit?.headers).get('apikey'), 'test-only-secret');
    assert.equal(JSON.parse(String(requestInit?.body)).expiresIn, 60);
  });
});

test('rejects signed download links with an origin outside the configured project', async () => {
  await withStorageEnvironment(async () => {
    globalThis.fetch = (async () => Response.json({ signedURL: 'https://attacker.example/download?token=x' })) as typeof fetch;
    await assert.rejects(
      () => createShortLivedSignedDownloadUrl({ bucket: 'patient-documents', key: 'nabd/v1/private/ab/test.pdf', expiresInSeconds: 60 }),
      (error: unknown) => error instanceof StorageProviderError && error.code === 'STORAGE_SIGNED_URL_INVALID',
    );
  });
});

test('rejects signed URL expirations longer than one minute', async () => {
  await withStorageEnvironment(async () => {
    await assert.rejects(
      () => createShortLivedSignedDownloadUrl({ bucket: 'patient-documents', key: 'nabd/v1/private/ab/test.pdf', expiresInSeconds: 61 }),
      (error: unknown) => error instanceof StorageProviderError && error.code === 'SIGNED_URL_EXPIRY_INVALID',
    );
  });
});
