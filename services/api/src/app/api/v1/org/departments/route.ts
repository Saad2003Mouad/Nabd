import { prisma } from '@nabd/db';
import { departmentCreateSchema } from '@nabd/contracts';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:read');
    const departments = await prisma.department.findMany({
      where: { organizationId: tenant.organizationId },
      orderBy: { name: 'asc' },
      include: { branch: { select: { id: true, name: true } }, _count: { select: { services: true } } },
    });
    return ok({ items: departments });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const input = departmentCreateSchema.parse(await readJson(request));

    if (input.branchId) {
      const branch = await prisma.organizationBranch.findFirst({
        where: { id: input.branchId, organizationId: tenant.organizationId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متوفر');
    }

    const existing = await prisma.department.findFirst({
      where: { organizationId: tenant.organizationId, code: input.code.toUpperCase() },
      select: { id: true },
    });
    if (existing) return fail(409, 'DEPARTMENT_CODE_EXISTS', 'يوجد قسم بنفس الكود');

    const department = await prisma.department.create({
      data: {
        organizationId: tenant.organizationId,
        branchId: input.branchId ?? null,
        name: input.name,
        code: input.code.toUpperCase(),
        description: input.description?.trim() || null,
        isActive: true,
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'department.created',
      entity: 'Department',
      entityId: department.id,
      metadata: { code: department.code, name: department.name },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(department, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
