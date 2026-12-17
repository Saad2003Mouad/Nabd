import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  code: z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9-]+$/, 'الكود يجب أن يحتوي حروفًا وأرقامًا فقط'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  type: z.enum(['CONSULTATION', 'FOLLOW_UP', 'CHECKUP', 'PROCEDURE', 'TELEMEDICINE', 'LAB', 'IMAGING']).default('CONSULTATION'),
  durationMinutes: z.number().int().min(5).max(240).default(30),
  price: z.number().min(0).max(10_000_000).default(0),
  departmentId: z.string().min(1).optional(),
  isBookable: z.boolean().default(true),
});

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const input = schema.parse(await readJson(request));

    if (input.departmentId) {
      const department = await prisma.department.findFirst({
        where: { id: input.departmentId, organizationId: tenant.organizationId },
        select: { id: true },
      });
      if (!department) return fail(422, 'DEPARTMENT_NOT_FOUND', 'القسم غير متوفر في هذه المؤسسة');
    }

    const existing = await prisma.organizationService.findFirst({
      where: { organizationId: tenant.organizationId, code: input.code },
      select: { id: true },
    });
    if (existing) return fail(409, 'CODE_EXISTS', 'يوجد خدمة بنفس الكود');

    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
      select: { currency: true },
    });

    const service = await prisma.organizationService.create({
      data: {
        organizationId: tenant.organizationId,
        departmentId: input.departmentId,
        code: input.code.toUpperCase(),
        name: input.name,
        description: input.description,
        type: input.type,
        durationMinutes: input.durationMinutes,
        price: input.price,
        currency: organization.currency,
        isActive: true,
        isBookable: input.isBookable,
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'service.created',
      entity: 'OrganizationService',
      entityId: service.id,
      metadata: { code: service.code, price: input.price },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(service, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
