import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING', 'RESOLVED', 'CLOSED']),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (!['SUPER_ADMIN', 'SUPPORT'].includes(admin.platformRole ?? '')) {
      return fail(403, 'PERMISSION_DENIED', 'إدارة تذاكر الدعم تتطلب صلاحية الدعم');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const ticket = await prisma.supportTicket.findUnique({ where: { id }, select: { id: true, status: true, subject: true } });
    if (!ticket) return fail(404, 'NOT_FOUND', 'التذكرة غير موجودة');

    const updated = await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: input.status,
        assignedToId: input.status === 'IN_PROGRESS' ? admin.id : undefined,
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'support_ticket.status_changed',
      entity: 'SupportTicket',
      entityId: ticket.id,
      metadata: { subject: ticket.subject, from: ticket.status, to: input.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
