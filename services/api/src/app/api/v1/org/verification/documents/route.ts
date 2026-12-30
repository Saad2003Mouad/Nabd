import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok } from '@/lib/http';
import { hasOrganizationPermission, requireActiveUser, requireOrganizationPermission } from '@/lib/storage/authorization';
import { readFormString, readSingleFileForm, validateFormFile } from '@/lib/storage/multipart';
import { discardManagedFile, stageManagedFile } from '@/lib/storage/service';
import { storageUploadLimit } from '@/lib/storage/validation';

export const runtime = 'nodejs';

const DOCUMENT_TYPES = new Set(['LICENSE', 'REGISTRATION', 'ADDRESS_PROOF', 'OTHER']);

function requestedOrganizationId(request: Request) {
  const url = new URL(request.url);
  return request.headers.get('x-nabd-organization')?.trim() || url.searchParams.get('organizationId')?.trim() || '';
}

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const organizationId = requestedOrganizationId(request) || user.memberships.find((item) => item.organizationId !== 'platform' && hasOrganizationPermission(user, item.organizationId, 'settings:read'))?.organizationId || '';
    if (!organizationId) return fail(403, 'NO_ORGANIZATION', 'لا توجد مؤسسة مرتبطة بالحساب');
    requireOrganizationPermission(user, organizationId, 'settings:read');
    const items = await prisma.verificationDocument.findMany({
      where: { organizationId, file: { is: { status: 'READY' } } },
      select: { id: true, type: true, status: true, createdAt: true, file: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return ok({ items, organizationId, maxUploadBytes: storageUploadLimit('organization-documents') });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const organizationId = requestedOrganizationId(request);
    if (!organizationId) return fail(422, 'ORGANIZATION_REQUIRED', 'حدد المؤسسة الحالية');
    requireOrganizationPermission(user, organizationId, 'settings:write');
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
    if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير موجودة');

    await enforceRateLimit({ key: `storage-upload:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    const maxUploadBytes = storageUploadLimit('organization-documents');
    const upload = await readSingleFileForm(request, maxUploadBytes);
    const type = readFormString(upload.form, 'type', 'OTHER');
    if (!DOCUMENT_TYPES.has(type)) return fail(422, 'INVALID_DOCUMENT_TYPE', 'نوع مستند المؤسسة غير مدعوم');
    const detected = validateFormFile(upload, 'organization-documents', maxUploadBytes);
    const staged = await stageManagedFile({
      bytes: upload.bytes,
      fileName: upload.fileName,
      mimeType: detected.mimeType,
      bucket: 'organization-documents',
      uploaderId: user.id,
      ownerType: 'ORGANIZATION',
      ownerId: organizationId,
      organizationId,
      isPublic: false,
    });

    let document;
    try {
      document = await prisma.$transaction(async (tx) => {
        const created = await tx.verificationDocument.create({
          data: { organizationId, fileId: staged.id, type, status: 'PENDING' },
          select: { id: true, type: true, status: true, createdAt: true },
        });
        await tx.fileObject.update({ where: { id: staged.id }, data: { status: 'READY' } });
        return created;
      });
    } catch (error) {
      await discardManagedFile(staged.id);
      throw error;
    }

    await writeAudit({ organizationId, actorUserId: user.id, action: 'file.organization_verification_uploaded', entity: 'VerificationDocument', entityId: document.id, metadata: { fileId: staged.id, type }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ document: { ...document, file: { id: staged.id, fileName: staged.fileName, mimeType: staged.mimeType, sizeBytes: staged.sizeBytes } }, downloadPath: `/api/v1/files/${staged.id}` }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
