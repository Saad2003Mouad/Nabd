import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';
import { readFormString, readSingleFileForm, validateFormFile } from '@/lib/storage/multipart';
import { discardManagedFile, stageManagedFile } from '@/lib/storage/service';
import { storageUploadLimit } from '@/lib/storage/validation';

export const runtime = 'nodejs';

const DOCUMENT_TYPES = new Set(['MEDICAL_LICENSE', 'IDENTITY', 'QUALIFICATION', 'OTHER']);

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذه الخدمة مخصصة لحساب الطبيب');
    const items = await prisma.verificationDocument.findMany({
      where: { doctorProfileId: user.doctorProfileId, file: { is: { status: 'READY' } } },
      select: { id: true, type: true, status: true, createdAt: true, file: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return ok({ items: items.map((item) => ({ ...item, deletable: ['PENDING', 'ADDITIONAL_INFO_REQUIRED'].includes(item.status) })), maxUploadBytes: storageUploadLimit('doctor-verification') });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذه الخدمة مخصصة لحساب الطبيب');
    await enforceRateLimit({ key: `storage-upload:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    const maxUploadBytes = storageUploadLimit('doctor-verification');
    const upload = await readSingleFileForm(request, maxUploadBytes);
    const type = readFormString(upload.form, 'type', 'OTHER');
    if (!DOCUMENT_TYPES.has(type)) return fail(422, 'INVALID_DOCUMENT_TYPE', 'نوع مستند الاعتماد غير مدعوم');
    const detected = validateFormFile(upload, 'doctor-verification', maxUploadBytes);
    const staged = await stageManagedFile({
      bytes: upload.bytes,
      fileName: upload.fileName,
      mimeType: detected.mimeType,
      bucket: 'doctor-verification',
      uploaderId: user.id,
      ownerType: 'DOCTOR_PROFILE',
      ownerId: user.doctorProfileId,
      isPublic: false,
    });

    let document;
    try {
      document = await prisma.$transaction(async (tx) => {
        const created = await tx.verificationDocument.create({
          data: { doctorProfileId: user.doctorProfileId!, fileId: staged.id, type, status: 'PENDING' },
          select: { id: true, type: true, status: true, createdAt: true },
        });
        await tx.fileObject.update({ where: { id: staged.id }, data: { status: 'READY' } });
        return created;
      });
    } catch (error) {
      await discardManagedFile(staged.id);
      throw error;
    }

    await writeAudit({ actorUserId: user.id, action: 'file.doctor_verification_uploaded', entity: 'VerificationDocument', entityId: document.id, metadata: { fileId: staged.id, type }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ document: { ...document, file: { id: staged.id, fileName: staged.fileName, mimeType: staged.mimeType, sizeBytes: staged.sizeBytes } }, downloadPath: `/api/v1/files/${staged.id}` }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
