import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok } from '@/lib/http';
import { assertLabOrderUploadAccess, hasOrganizationPermission, requireActiveUser } from '@/lib/storage/authorization';
import { readSingleFileForm, validateFormFile } from '@/lib/storage/multipart';
import { discardManagedFile, markManagedFileReady, stageManagedFile } from '@/lib/storage/service';
import { storageUploadLimit } from '@/lib/storage/validation';

export const runtime = 'nodejs';

async function getOrder(id: string) {
  return prisma.labOrder.findUnique({
    where: { id },
    select: {
      id: true,
      organizationId: true,
      doctorProfileId: true,
      status: true,
      organizationPatient: { select: { patientProfileId: true } },
    },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const order = await getOrder(id);
    if (!order) return fail(404, 'LAB_ORDER_NOT_FOUND', 'طلب التحليل غير موجود');

    const patientOwnsOrder = user.patientProfileId === order.organizationPatient.patientProfileId;
    const assignedDoctor = user.doctorProfileId === order.doctorProfileId && Boolean(await prisma.doctorOrganization.findFirst({ where: { doctorProfileId: order.doctorProfileId, organizationId: order.organizationId, status: 'ACTIVE' }, select: { id: true } }));
    const labReader = hasOrganizationPermission(user, order.organizationId, 'labs:read') || hasOrganizationPermission(user, order.organizationId, 'labs:write');
    if (!patientOwnsOrder && !assignedDoctor && !labReader) return fail(403, 'FILE_PERMISSION_DENIED', 'لا تملك صلاحية الوصول إلى تقارير هذا الطلب');

    const items = await prisma.fileObject.findMany({
      where: { ownerType: 'LAB_ORDER', ownerId: id, organizationId: order.organizationId, bucket: 'lab-reports', status: 'READY', isPublic: false },
      select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return ok({ items, maxUploadBytes: storageUploadLimit('lab-reports') });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const order = await getOrder(id);
    if (!order) return fail(404, 'LAB_ORDER_NOT_FOUND', 'طلب التحليل غير موجود');
    if (order.status === 'CANCELLED') return fail(409, 'LAB_ORDER_CANCELLED', 'لا يمكن إضافة تقرير لطلب ملغي');
    await assertLabOrderUploadAccess(user, order);

    await enforceRateLimit({ key: `storage-upload:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    const maxUploadBytes = storageUploadLimit('lab-reports');
    const upload = await readSingleFileForm(request, maxUploadBytes);
    const detected = validateFormFile(upload, 'lab-reports', maxUploadBytes);
    const staged = await stageManagedFile({
      bytes: upload.bytes,
      fileName: upload.fileName,
      mimeType: detected.mimeType,
      bucket: 'lab-reports',
      uploaderId: user.id,
      ownerType: 'LAB_ORDER',
      ownerId: order.id,
      organizationId: order.organizationId,
      isPublic: false,
    });

    let file;
    try {
      file = await markManagedFileReady(staged.id);
    } catch (error) {
      await discardManagedFile(staged.id);
      throw error;
    }
    await writeAudit({ organizationId: order.organizationId, actorUserId: user.id, action: 'file.lab_report_uploaded', entity: 'FileObject', entityId: file.id, metadata: { labOrderId: order.id, mimeType: file.mimeType, sizeBytes: file.sizeBytes }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ file: { id: file.id, fileName: file.fileName, mimeType: file.mimeType, sizeBytes: file.sizeBytes, createdAt: file.createdAt }, downloadPath: `/api/v1/files/${file.id}` }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
