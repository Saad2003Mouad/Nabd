import { hasPlatformPermission } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';
import { readSingleFileForm, validateFormFile } from '@/lib/storage/multipart';
import { discardManagedFile, markManagedFileReady, stageManagedFile } from '@/lib/storage/service';
import { storageUploadLimit } from '@/lib/storage/validation';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    if (!hasPlatformPermission(user, 'media:manage')) {
      return fail(403, 'PERMISSION_DENIED', 'رفع الوسائط العامة يتطلب صلاحية إدارة الوسائط العامة');
    }
    await enforceRateLimit({ key: `storage-upload:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    const maxUploadBytes = storageUploadLimit('public-media');
    const upload = await readSingleFileForm(request, maxUploadBytes);
    const detected = validateFormFile(upload, 'public-media', maxUploadBytes);
    const staged = await stageManagedFile({
      bytes: upload.bytes,
      fileName: upload.fileName,
      mimeType: detected.mimeType,
      bucket: 'public-media',
      uploaderId: user.id,
      ownerType: 'PLATFORM',
      isPublic: true,
    });
    let file;
    try {
      file = await markManagedFileReady(staged.id);
    } catch (error) {
      await discardManagedFile(staged.id);
      throw error;
    }
    await writeAudit({ actorUserId: user.id, action: 'file.public_media_uploaded', entity: 'FileObject', entityId: file.id, metadata: { mimeType: file.mimeType, sizeBytes: file.sizeBytes }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ file: { id: file.id, fileName: file.fileName, mimeType: file.mimeType, sizeBytes: file.sizeBytes }, publicPath: `/api/v1/public/media/${file.id}` }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
