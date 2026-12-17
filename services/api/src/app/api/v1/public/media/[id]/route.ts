import { prisma } from '@nabd/db';
import { handleError, fail } from '@/lib/http';
import { streamManagedFile } from '@/lib/storage/service';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const file = await prisma.fileObject.findUnique({
      where: { id },
      select: { id: true, bucket: true, storageKey: true, fileName: true, mimeType: true, sizeBytes: true, status: true, isPublic: true },
    });
    if (!file || file.bucket !== 'public-media' || !file.isPublic || file.status !== 'READY' || !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimeType)) {
      return fail(404, 'NOT_FOUND', 'الوسيط العام غير موجود');
    }

    const upstream = await streamManagedFile(file);
    return new Response(upstream.body, {
      headers: {
        'content-type': file.mimeType,
        'content-length': String(file.sizeBytes),
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
