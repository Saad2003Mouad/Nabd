import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';
import { readFormString, readSingleFileForm, validateFormFile } from '@/lib/storage/multipart';
import { discardManagedFile, markManagedFileReady, stageManagedFile } from '@/lib/storage/service';
import { storageUploadLimit } from '@/lib/storage/validation';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذه الخدمة مخصصة لحساب المريض');
    const [personalFiles, labReports] = await Promise.all([
      prisma.fileObject.findMany({
        where: { ownerType: 'PATIENT_PROFILE', ownerId: user.patientProfileId, status: 'READY', isPublic: false, bucket: { in: ['patient-documents', 'lab-reports'] } },
        select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true, bucket: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.$queryRaw<Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: Date; bucket: string }>>`
        SELECT f."id", f."fileName", f."mimeType", f."sizeBytes", f."createdAt", f."bucket"
        FROM "FileObject" f
        JOIN "LabOrder" lo ON lo."id" = f."ownerId"
        JOIN "OrganizationPatient" op ON op."id" = lo."organizationPatientId"
        WHERE op."patientProfileId" = ${user.patientProfileId}
          AND f."ownerType" = 'LAB_ORDER'
          AND f."bucket" = 'lab-reports'
          AND f."status" = 'READY'
          AND f."isPublic" = false
        ORDER BY f."createdAt" DESC
        LIMIT 100
      `,
    ]);
    const items = [...personalFiles, ...labReports]
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
      .slice(0, 100);
    return ok({ items, uploadLimits: { DOCUMENT: storageUploadLimit('patient-documents'), LAB_REPORT: storageUploadLimit('lab-reports') } });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذه الخدمة مخصصة لحساب المريض');

    await enforceRateLimit({ key: `storage-upload:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    const maxIntakeBytes = Math.max(storageUploadLimit('patient-documents'), storageUploadLimit('lab-reports'));
    const upload = await readSingleFileForm(request, maxIntakeBytes);
    const kind = readFormString(upload.form, 'kind', 'DOCUMENT');
    if (kind !== 'DOCUMENT' && kind !== 'LAB_REPORT') return fail(422, 'INVALID_FILE_KIND', 'فئة الملف غير مدعومة');
    const bucket = kind === 'LAB_REPORT' ? 'lab-reports' : 'patient-documents';
    const detected = validateFormFile(upload, bucket, storageUploadLimit(bucket));
    const staged = await stageManagedFile({
      bytes: upload.bytes,
      fileName: upload.fileName,
      mimeType: detected.mimeType,
      bucket,
      uploaderId: user.id,
      ownerType: 'PATIENT_PROFILE',
      ownerId: user.patientProfileId,
      isPublic: false,
    });

    let file;
    try {
      file = await markManagedFileReady(staged.id);
    } catch (error) {
      await discardManagedFile(staged.id);
      throw error;
    }
    await writeAudit({
      actorUserId: user.id,
      action: 'file.uploaded',
      entity: 'FileObject',
      entityId: file.id,
      metadata: { bucket: file.bucket, mimeType: file.mimeType, sizeBytes: file.sizeBytes, ownerType: file.ownerType },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ file: { id: file.id, fileName: file.fileName, mimeType: file.mimeType, sizeBytes: file.sizeBytes, createdAt: file.createdAt }, downloadPath: `/api/v1/files/${file.id}` }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
