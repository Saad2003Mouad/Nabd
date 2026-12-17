import { createHash, randomUUID } from 'node:crypto';
import { prisma } from '@nabd/db';
import {
  assertStorageConfiguration,
  downloadStorageObjectBytes,
  getStorageObjectInfo,
  uploadStorageObject,
} from '../services/api/src/lib/storage/supabase-rest-core';
import { extensionForMime, sanitizeFileName, validateUploadBytes } from '../services/api/src/lib/storage/validation';

const PAGE_SIZE = 20;
const APPLY = process.argv.includes('--apply');

function checksum(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

function isMissingObject(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'STORAGE_OBJECT_NOT_FOUND';
}

async function migrateOne(attachment: {
  id: string;
  messageId: string;
  fileObjectId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Uint8Array | null;
  message: { senderId: string; conversation: { organizationId: string } };
}) {
  if (!attachment.data) return 'already-migrated' as const;
  const bytes = new Uint8Array(attachment.data);
  if (bytes.byteLength !== attachment.sizeBytes) throw new Error('stored size does not match database metadata');
  const validated = validateUploadBytes({ bytes, declaredMime: attachment.mimeType, bucket: 'message-attachment' });
  const safeName = sanitizeFileName(attachment.fileName);
  const sourceChecksum = checksum(bytes);

  let metadata = attachment.fileObjectId
    ? await prisma.fileObject.findUnique({ where: { id: attachment.fileObjectId } })
    : await prisma.fileObject.findFirst({ where: { ownerType: 'MESSAGE_ATTACHMENT', ownerId: attachment.id, bucket: 'patient-documents' } });

  if (attachment.fileObjectId && !metadata) throw new Error('linked file metadata is missing');
  if (metadata && (metadata.bucket !== 'patient-documents' || metadata.ownerType !== 'MESSAGE_ATTACHMENT' || (metadata.ownerId && metadata.ownerId !== attachment.id))) {
    throw new Error('linked file metadata does not match this attachment');
  }
  if (metadata && metadata.organizationId !== attachment.message.conversation.organizationId) {
    throw new Error('linked file metadata belongs to a different organization');
  }

  if (!metadata) {
    metadata = await prisma.fileObject.create({
      data: {
        organizationId: attachment.message.conversation.organizationId,
        uploaderId: attachment.message.senderId,
        ownerType: 'MESSAGE_ATTACHMENT',
        ownerId: attachment.id,
        bucket: 'patient-documents',
        storageKey: `nabd/v1/private/${randomUUID().slice(0, 2)}/${randomUUID()}.${extensionForMime(validated.mimeType)}`,
        fileName: safeName,
        mimeType: validated.mimeType,
        sizeBytes: bytes.byteLength,
        checksum: sourceChecksum,
        status: 'PENDING',
        isPublic: false,
      },
    });
  }

  // Claim the attachment before uploading. If two operators start the job at
  // once, only one metadata row can become the attachment's active mapping;
  // the other run adopts that winner and leaves its unused row quarantined.
  if (!attachment.fileObjectId) {
    const claim = await prisma.messageAttachment.updateMany({
      where: { id: attachment.id, fileObjectId: null, data: { not: null } },
      data: { fileObjectId: metadata.id },
    });
    if (!claim.count) {
      const current = await prisma.messageAttachment.findUnique({
        where: { id: attachment.id },
        select: { fileObjectId: true, data: true },
      });
      if (!current) {
        await prisma.fileObject.update({ where: { id: metadata.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
        return 'already-migrated';
      }
      if (!current.data) {
        const verified = current.fileObjectId === metadata.id
          ? await prisma.fileObject.findUnique({ where: { id: metadata.id }, select: { status: true, checksum: true } })
          : null;
        if (verified?.status === 'READY' && verified.checksum === sourceChecksum) return 'already-migrated';
        await prisma.fileObject.update({ where: { id: metadata.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
        throw new Error('attachment bytes were cleared without a verified linked object');
      }
      if (!current.fileObjectId) throw new Error('attachment migration claim raced; retry the row');
      if (current.fileObjectId !== metadata.id) {
        await prisma.fileObject.update({ where: { id: metadata.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
        metadata = await prisma.fileObject.findUnique({ where: { id: current.fileObjectId } });
        if (!metadata) throw new Error('winning attachment file metadata is missing');
      }
    }
  }

  if (metadata.ownerId === null) {
    metadata = await prisma.fileObject.update({ where: { id: metadata.id }, data: { ownerId: attachment.id } });
  }
  if (
    metadata.bucket !== 'patient-documents' ||
    metadata.ownerType !== 'MESSAGE_ATTACHMENT' ||
    metadata.ownerId !== attachment.id ||
    metadata.organizationId !== attachment.message.conversation.organizationId
  ) {
    throw new Error('winning file metadata does not match this attachment');
  }

  if (metadata.checksum && metadata.checksum !== sourceChecksum) throw new Error('stored checksum does not match database metadata');
  const object = { bucket: 'patient-documents' as const, key: metadata.storageKey };
  let objectExists = false;
  try {
    const info = await getStorageObjectInfo(object);
    objectExists = true;
    if (info.sizeBytes !== bytes.byteLength) throw new Error('remote object size does not match source');
  } catch (error) {
    if (!isMissingObject(error)) throw error;
  }
  if (!objectExists) {
    await uploadStorageObject({ ...object, bytes, mimeType: validated.mimeType });
  }

  const uploaded = await downloadStorageObjectBytes(object);
  if (uploaded.byteLength !== bytes.byteLength || checksum(uploaded) !== sourceChecksum) {
    await prisma.fileObject.update({ where: { id: metadata.id }, data: { status: 'QUARANTINED' } }).catch(() => undefined);
    throw new Error('remote checksum verification failed; source bytes were retained');
  }

  return prisma.$transaction(async (tx) => {
    const current = await tx.messageAttachment.findUnique({
      where: { id: attachment.id },
      select: { fileObjectId: true, data: true, sizeBytes: true },
    });
    if (!current) return 'already-migrated' as const;
    if (current.fileObjectId !== metadata.id) throw new Error('attachment migration claim changed; source bytes were retained');
    if (!current.data) {
      const ready = await tx.fileObject.findUnique({ where: { id: metadata.id }, select: { status: true, checksum: true } });
      if (ready?.status === 'READY' && ready.checksum === sourceChecksum) return 'already-migrated' as const;
      throw new Error('attachment bytes were cleared without a verified linked object');
    }
    const currentBytes = new Uint8Array(current.data);
    if (current.sizeBytes !== bytes.byteLength || checksum(currentBytes) !== sourceChecksum) {
      throw new Error('source attachment changed during migration; source bytes were retained');
    }
    const cleared = await tx.messageAttachment.updateMany({
      where: { id: attachment.id, fileObjectId: metadata.id, data: { not: null } },
      data: { data: null },
    });
    if (cleared.count !== 1) throw new Error('attachment bytes changed during finalization; source bytes were retained');
    await tx.fileObject.update({
      where: { id: metadata.id },
      data: { status: 'READY', ownerId: attachment.id, checksum: sourceChecksum, mimeType: validated.mimeType, sizeBytes: bytes.byteLength },
    });
    return 'migrated' as const;
  });
}

async function retryMigration(attachment: Parameters<typeof migrateOne>[0]) {
  let error: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await migrateOne(attachment);
    } catch (caught) {
      error = caught;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  throw error;
}

async function main() {
  if (APPLY && (process.env.NABD_STORAGE_PROVIDER ?? 'disabled').trim().toLowerCase() !== 'supabase') {
    throw new Error('Set NABD_STORAGE_PROVIDER=supabase and the server-only Supabase URL/secret key first.');
  }
  if (APPLY) assertStorageConfiguration();
  if (APPLY && process.env.NABD_STORAGE_MIGRATION_CONFIRM !== 'YES') {
    throw new Error('Apply mode requires NABD_STORAGE_MIGRATION_CONFIRM=YES. The default mode is read-only dry-run.');
  }

  const pendingCount = await prisma.messageAttachment.count({ where: { data: { not: null } } });
  const pendingSize = await prisma.messageAttachment.aggregate({ where: { data: { not: null } }, _sum: { sizeBytes: true } });
  if (!APPLY) {
    process.stdout.write(JSON.stringify({ mode: 'dry-run', attachmentsWithDatabaseBytes: pendingCount, totalBytes: pendingSize._sum.sizeBytes ?? 0 }) + '\n');
    return;
  }

  let cursor: string | undefined;
  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  const failures: Array<{ attachmentId: string; reason: string }> = [];

  while (true) {
    const rows = await prisma.messageAttachment.findMany({
      where: { data: { not: null } },
      orderBy: { id: 'asc' },
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: {
        id: true,
        messageId: true,
        fileObjectId: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        data: true,
        message: { select: { senderId: true, conversation: { select: { organizationId: true } } } },
      },
    });
    if (!rows.length) break;

    for (const row of rows) {
      processed += 1;
      try {
        const result = await retryMigration(row);
        if (result === 'migrated') succeeded += 1;
      } catch (error) {
        failed += 1;
        failures.push({ attachmentId: row.id, reason: error instanceof Error ? error.message : 'unknown error' });
      }
      if (processed % 10 === 0 || processed === pendingCount) {
        process.stdout.write(JSON.stringify({ mode: 'apply', processed, total: pendingCount, migrated: succeeded, failed }) + '\n');
      }
    }
    cursor = rows[rows.length - 1]?.id;
  }

  process.stdout.write(JSON.stringify({ mode: 'apply', processed, migrated: succeeded, failed, failures }) + '\n');
  if (failed) process.exitCode = 1;
}

main()
  .catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'migration failed'}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
