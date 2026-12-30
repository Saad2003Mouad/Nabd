import { HttpError } from '@nabd/auth';
import { getCircuitBreaker } from '../circuit-breaker';
import type { StorageBucket } from './validation';

const storageBreaker = getCircuitBreaker('supabase-storage', { failureThreshold: 5, cooldownMs: 30_000 });

export class StorageProviderError extends HttpError {
  constructor(code = 'STORAGE_PROVIDER_ERROR') {
    super(503, code, 'تعذر الوصول إلى مخزن الملفات الآمن. حاول لاحقًا.');
    this.name = 'StorageProviderError';
  }
}

function storageConfig() {
  const provider = (process.env.NABD_STORAGE_PROVIDER ?? 'disabled').trim().toLowerCase();
  if (provider !== 'supabase') throw new StorageProviderError('STORAGE_NOT_CONFIGURED');

  const rawUrl = process.env.NABD_SUPABASE_URL?.trim();
  const secretKey = process.env.NABD_SUPABASE_SECRET_KEY?.trim();
  if (!rawUrl || !secretKey) throw new StorageProviderError('STORAGE_NOT_CONFIGURED');

  let baseUrl: URL;
  try {
    baseUrl = new URL(rawUrl);
  } catch {
    throw new StorageProviderError('STORAGE_NOT_CONFIGURED');
  }
  if (!['https:', 'http:'].includes(baseUrl.protocol) || baseUrl.username || baseUrl.password) {
    throw new StorageProviderError('STORAGE_NOT_CONFIGURED');
  }
  return { baseUrl, secretKey };
}

export function assertStorageConfiguration() {
  storageConfig();
}

function assertBucket(bucket: string): asserts bucket is StorageBucket {
  if (!['patient-documents', 'lab-reports', 'doctor-verification', 'organization-documents', 'public-media'].includes(bucket)) {
    throw new StorageProviderError('STORAGE_BUCKET_NOT_ALLOWED');
  }
}

function assertStorageKey(key: string) {
  const segments = key.split('/');
  if (
    !key ||
    key.length > 512 ||
    segments.length < 2 ||
    segments.some((part) => !part || part === '.' || part === '..' || !/^[A-Za-z0-9._-]{1,120}$/.test(part))
  ) throw new StorageProviderError('STORAGE_KEY_INVALID');
}

function objectUrl(endpoint: 'upload' | 'authenticated' | 'info' | 'sign', bucket: string, key: string) {
  assertBucket(bucket);
  assertStorageKey(key);
  const { baseUrl } = storageConfig();
  const encoded = key.split('/').map(encodeURIComponent).join('/');
  const prefix = endpoint === 'upload' ? 'object' : `object/${endpoint}`;
  return new URL(`/storage/v1/${prefix}/${encodeURIComponent(bucket)}/${encoded}`, baseUrl);
}

async function storageFetch(url: URL, init: RequestInit = {}) {
  const { secretKey } = storageConfig();
  if (!storageBreaker.canExecute()) {
    throw new StorageProviderError('STORAGE_CIRCUIT_OPEN');
  }
  try {
    const res = await fetch(url, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(30_000),
      headers: {
        apikey: secretKey,
        authorization: `Bearer ${secretKey}`,
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
    if (res.status >= 500) storageBreaker.recordFailure();
    else storageBreaker.recordSuccess();
    return res;
  } catch {
    storageBreaker.recordFailure();
    throw new StorageProviderError('STORAGE_UNAVAILABLE');
  }
}

function requireSuccess(response: Response) {
  if (response.ok) return;
  void response.body?.cancel();
  if (response.status === 404) throw new StorageProviderError('STORAGE_OBJECT_NOT_FOUND');
  if (response.status === 413) throw new StorageProviderError('STORAGE_FILE_TOO_LARGE');
  throw new StorageProviderError('STORAGE_PROVIDER_ERROR');
}

export async function uploadStorageObject(input: {
  bucket: StorageBucket;
  key: string;
  bytes: Uint8Array;
  mimeType: string;
}) {
  const response = await storageFetch(objectUrl('upload', input.bucket, input.key), {
    method: 'POST',
    headers: {
      'content-type': input.mimeType,
      'cache-control': '60',
      'x-upsert': 'false',
    },
    body: Buffer.from(input.bytes),
  });
  requireSuccess(response);
  await response.body?.cancel();
}

export async function downloadStorageObject(input: { bucket: StorageBucket; key: string }) {
  const response = await storageFetch(objectUrl('authenticated', input.bucket, input.key), { method: 'GET' });
  requireSuccess(response);
  return response;
}

export async function downloadStorageObjectBytes(input: { bucket: StorageBucket; key: string }) {
  const response = await downloadStorageObject(input);
  return new Uint8Array(await response.arrayBuffer());
}

export async function getStorageObjectInfo(input: { bucket: StorageBucket; key: string }) {
  const response = await storageFetch(objectUrl('info', input.bucket, input.key), { method: 'HEAD' });
  requireSuccess(response);
  return {
    sizeBytes: Number(response.headers.get('content-length') ?? '0'),
    mimeType: response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? null,
    etag: response.headers.get('etag'),
  };
}

export async function storageObjectExists(input: { bucket: StorageBucket; key: string }) {
  try {
    await getStorageObjectInfo(input);
    return true;
  } catch (error) {
    if (error instanceof StorageProviderError && error.code === 'STORAGE_OBJECT_NOT_FOUND') return false;
    throw error;
  }
}

export async function deleteStorageObject(input: { bucket: StorageBucket; key: string }) {
  assertBucket(input.bucket);
  assertStorageKey(input.key);
  const { baseUrl } = storageConfig();
  const url = new URL(`/storage/v1/object/${encodeURIComponent(input.bucket)}`, baseUrl);
  const response = await storageFetch(url, {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: [input.key] }),
  });
  if (response.status === 404) {
    await response.body?.cancel();
    return;
  }
  requireSuccess(response);
  await response.body?.cancel();
}

export async function createShortLivedSignedDownloadUrl(input: {
  bucket: StorageBucket;
  key: string;
  expiresInSeconds: number;
}) {
  if (!Number.isInteger(input.expiresInSeconds) || input.expiresInSeconds < 1 || input.expiresInSeconds > 60) {
    throw new StorageProviderError('SIGNED_URL_EXPIRY_INVALID');
  }
  const response = await storageFetch(objectUrl('sign', input.bucket, input.key), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: input.expiresInSeconds }),
  });
  requireSuccess(response);
  const payload = (await response.json()) as { signedURL?: unknown };
  if (typeof payload.signedURL !== 'string' || !payload.signedURL) throw new StorageProviderError();
  const baseUrl = storageConfig().baseUrl;
  const signedUrl = new URL(payload.signedURL, baseUrl);
  if (signedUrl.origin !== baseUrl.origin || signedUrl.username || signedUrl.password) {
    throw new StorageProviderError('STORAGE_SIGNED_URL_INVALID');
  }
  return signedUrl.toString();
}

export function publicStorageObjectUrl(input: { bucket: 'public-media'; key: string }) {
  assertStorageKey(input.key);
  const { baseUrl } = storageConfig();
  const encoded = input.key.split('/').map(encodeURIComponent).join('/');
  return new URL(`/storage/v1/object/public/public-media/${encoded}`, baseUrl).toString();
}
