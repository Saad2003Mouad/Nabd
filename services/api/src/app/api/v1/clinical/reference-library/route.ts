import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin, requireSession } from '@nabd/auth';
import {
  enqueueOutboxEvent,
  listReferenceDocuments,
  searchApprovedReferenceSections,
  writeAudit,
} from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const enqueueSchema = z.object({
  action: z.enum(['ENQUEUE_OCR', 'REINDEX']),
  sourceDocumentId: z.string().min(1).max(120).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId && !user.platformRole) {
      return fail(403, 'CLINICAL_ROLE_REQUIRED', 'الوصول إلى مكتبة المراجع الطبية مخصص للأطباء وإدارة المنصة');
    }

    const url = new URL(request.url);
    const query = url.searchParams.get('q')?.trim() ?? '';
    const documentId = url.searchParams.get('documentId')?.trim() || null;
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 12), 1), 30);

    const [catalog, search] = await Promise.all([
      listReferenceDocuments(prisma),
      query.length >= 2 ? searchApprovedReferenceSections(prisma, query, { limit, documentId }) : Promise.resolve(null),
    ]);

    return ok({
      operational: catalog.operational,
      blocked: catalog.blocked,
      search,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (!admin.platformRole || !['SUPER_ADMIN', 'COMPLIANCE'].includes(admin.platformRole)) {
      return fail(403, 'PERMISSION_DENIED', 'جدولة معالجة OCR أو إعادة الفهرسة تتطلب صلاحية مشرف أو امتثال');
    }

    const input = enqueueSchema.parse(await readJson(request));
    const event = await enqueueOutboxEvent(
      prisma,
      input.action === 'ENQUEUE_OCR' ? 'REFERENCE_OCR_PROCESS' : 'KNOWLEDGE_REINDEX',
      {
        sourceDocumentId: input.sourceDocumentId ?? null,
        requestedById: admin.id,
      },
    );

    await writeAudit({
      actorUserId: admin.id,
      action: `clinical.reference_library.${input.action.toLowerCase()}`,
      entity: 'OutboxEvent',
      entityId: event.id,
      metadata: { sourceDocumentId: input.sourceDocumentId ?? null },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ queuedEventId: event.id, type: event.type, status: event.status }, { status: 202 });
  } catch (error) {
    return handleError(error);
  }
}
