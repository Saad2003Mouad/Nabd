import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(12).regex(/^[A-Za-z0-9-]+$/, 'الكود يجب أن يحتوي حروفًا وأرقامًا فقط'),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(160).optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
});

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const input = schema.parse(await readJson(request));

    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
      select: { timezone: true, _count: { select: { branches: true } } },
    });

    const existing = await prisma.organizationBranch.findFirst({
      where: { organizationId: tenant.organizationId, code: input.code.toUpperCase() },
      select: { id: true },
    });
    if (existing) return fail(409, 'BRANCH_CODE_EXISTS', 'يوجد فرع بنفس الكود');

    const branch = await prisma.organizationBranch.create({
      data: {
        organizationId: tenant.organizationId,
        name: input.name,
        code: input.code.toUpperCase(),
        address: input.address,
        city: input.city,
        phone: input.phone,
        email: input.email || undefined,
        timezone: input.timezone || organization.timezone,
        isPrimary: organization._count.branches === 0,
        isActive: true,
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'branch.created',
      entity: 'OrganizationBranch',
      entityId: branch.id,
      metadata: { code: branch.code, name: branch.name },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(branch, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
