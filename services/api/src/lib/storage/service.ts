import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { prisma } from '@nabd/db';
import { HttpError } from '@nabd/auth';
import {
  assertStorageConfiguration,
  deleteStorageObject,
  downloadStorageObject,
  downloadStorageObjectBytes,
  uploadStorageObject,
} from './supabase-rest';
import { extensionForMime, sanitizeFileName, type StorageBucket } from './validation';

export type ManagedFileInput = {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  bucket: StorageBucket;
  uploaderId: string;
  ownerType: string;
  ownerId?: string | null;
  organizationId?: string | null;
  isPublic?: boolean;
};

export function storageMode() {
  const mode = (process.env.NABD_STORAGE_PROVIDER ?? 'disabled').trim().toLowerCase();
  if (mode !== 'disabled' && mode !== 'supabase') {
    throw new HttpError(503, 'STORAGE_PROVIDER_INVALID', 'إعداد مزود التخزين غير صالح');
  }
  return mode;
}

export function assertSupabaseStorageEnabled() {
  if (storageMode() !== 'supabase') {
    throw new HttpError(503, 'STORAGE_NOT_CONFIGURED', 'رفع الملفات الآمن غير مهيأ حاليًا');
  }
  assertStorageConfiguration();
}

export function sha256(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function createStorageKey(bucket: StorageBucket, mimeType: string) {
  const extension = extensionForMime(mimeType);
  const namespace = bucket === 'public-media' ? 'public' : 'private';
  const id = randomUUID();
  return `nabd/v1/${namespace}/${id.slice(0, 2)}/${id}.${extension}`;
}

/**
 * Writes a PENDING metadata record before uploading bytes. Call
 * markManagedFileReady only after the related owner record is committed.
 */
export async function stageManagedFile(input: ManagedFileInput) {
  assertSupabaseStorageEnabled();
  const fileName = sanitizeFileName(input.fileName);
  const storageKey = createStorageKey(input.bucket, input.mimeType);
  const record = await prisma.fileObject.create({
    data: {
      organizationId: input.organizationId ?? null,
      uploaderId: input.uploaderId,
      ownerType: input.ownerType,
      ownerId: input.ownerId ?? null,
      bucket: input.bucket,
      storageKey,
      fileName,
      mimeType: input.mimeType,
      sizeBytes: input.bytes.byteLength,
      checksum: sha256(input.bytes),
      status: 'PENDING',
      isPublic: input.isPublic ?? input.bucket === 'public-media',
    },
  });

  try {
    await uploadStorageObject({ bucket: input.bucket, key: storageKey, bytes: input.bytes, mimeType: input.mimeType });
    return record;
  } catch (error) {
    try {
      await deleteStorageObject({ bucket: input.bucket, key: storageKey });
      await prisma.fileObject.update({ where: { id: record.id }, data: { status: 'DELETED' } });
    } catch {
      await prisma.fileObject.update({ where: { id: record.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
    }
    throw error;
  }
}

export async function markManagedFileReady(fileId: string, ownerId?: string | null) {
  return prisma.fileObject.update({
    where: { id: fileId },
    data: { status: 'READY', ...(ownerId !== undefined ? { ownerId } : {}) },
  });
}

/** Compensating action for a failed relational metadata write. */
export async function discardManagedFile(fileId: string) {
  const record = await prisma.fileObject.findUnique({
    where: { id: fileId },
    select: { id: true, bucket: true, storageKey: true },
  });
  if (!record) return;

  try {
    await deleteStorageObject({ bucket: record.bucket as StorageBucket, key: record.storageKey });
    await prisma.fileObject.update({ where: { id: record.id }, data: { status: 'DELETED' } });
  } catch {
    await prisma.fileObject.update({ where: { id: record.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
  }
}

export async function streamManagedFile(record: { bucket: string; storageKey: string }) {
  return downloadStorageObject({ bucket: record.bucket as StorageBucket, key: record.storageKey });
}

export async function readManagedFileBytes(record: { bucket: string; storageKey: string }) {
  return downloadStorageObjectBytes({ bucket: record.bucket as StorageBucket, key: record.storageKey });
}

export async function removeManagedFile(record: { id: string; bucket: string; storageKey: string }) {
  await prisma.fileObject.update({ where: { id: record.id }, data: { status: 'QUARANTINED' } });
  await deleteStorageObject({ bucket: record.bucket as StorageBucket, key: record.storageKey });
  return prisma.fileObject.update({ where: { id: record.id }, data: { status: 'DELETED' } });
}
