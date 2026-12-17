import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';
import {
  assertStoredFileDeleteAccess,
  assertStoredFileReadAccess,
  requireActiveUser,
} from '@/lib/storage/authorization';
import { removeManagedFile, streamManagedFile } from '@/lib/storage/service';
import { privateDownloadHeaders } from '@/lib/storage/headers';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const file = await prisma.fileObject.findUnique({ where: { id } });
    if (!file) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
    await assertStoredFileReadAccess(user, file);

    const upstream = await streamManagedFile(file);
    await writeAudit({
      organizationId: file.organizationId,
      actorUserId: user.id,
      action: 'file.downloaded',
      entity: 'FileObject',
      entityId: file.id,
      metadata: { bucket: file.bucket, mimeType: file.mimeType, sizeBytes: file.sizeBytes },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return new Response(upstream.body, { status: 200, headers: privateDownloadHeaders(file) });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const file = await prisma.fileObject.findUnique({ where: { id } });
    if (!file) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
    await assertStoredFileDeleteAccess(user, file);
    if (file.status === 'DELETED') return ok({ deleted: true });

    await removeManagedFile(file);
    await writeAudit({
      organizationId: file.organizationId,
      actorUserId: user.id,
      action: 'file.deleted',
      entity: 'FileObject',
      entityId: file.id,
      metadata: { bucket: file.bucket, ownerType: file.ownerType },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
