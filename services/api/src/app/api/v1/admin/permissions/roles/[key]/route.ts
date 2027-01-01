import { prisma } from '@nabd/db';
import {
  computeEffectivePermissions,
  hasPermissionInSet,
  requirePlatformPermission,
  validateDelegatedPermissionChange,
} from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { PLATFORM_PERMISSION_KEYS } from '@nabd/contracts';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { listActivePlatformAdmins, loadPlatformRoles } from '@/lib/rbac-admin';

const schema = z.object({
  permissions: z.array(z.string().trim().min(1).max(80)).max(100),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const admin = await requirePlatformPermission(request, 'platform:permissions');
    const { key } = await params;
    const input = schema.parse(await readJson(request));
    const actorMembership = admin.memberships.find((membership) => membership.organizationId === 'platform');
    const actorPermissions = actorMembership?.permissions ?? [];

    const role = await prisma.role.findFirst({
      where: { organizationId: null, key },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, isActive: true, scope: true } } },
        },
      },
    });
    if (!role) return fail(404, 'NOT_FOUND', 'دور المنصة غير موجود');

    const requested = Array.from(new Set(input.permissions));
    const unknown = requested.find((permission) => !PLATFORM_PERMISSION_KEYS.includes(permission));
    if (unknown) return fail(422, 'UNKNOWN_PERMISSION', `صلاحية غير صالحة: ${unknown}`);

    const currentKeys = role.permissions
      .filter((item) => item.permission.isActive && item.permission.scope === 'PLATFORM')
      .map((item) => item.permission.key);

    const delegation = validateDelegatedPermissionChange({
      actorPermissions,
      targetCurrentPermissions: currentKeys,
      nextPermissions: requested,
      assignableKeys: PLATFORM_PERMISSION_KEYS,
      requiredActorPermission: 'platform:permissions',
    });
    if (!delegation.ok) return fail(403, 'PERMISSION_DENIED', delegation.message);

    if (role.key === admin.platformRole) {
      for (const critical of ['platform:read', 'platform:permissions']) {
        if (currentKeys.includes(critical) && !requested.includes(critical)) {
          return fail(422, 'SELF_LOCKOUT', 'لا يمكن إزالة صلاحية أساسية من دورك الحالي');
        }
      }
    }

    const activeAdmins = await listActivePlatformAdmins();
    const retainsAdminAccess = activeAdmins.some((adminUser) => {
      const effective =
        adminUser.platformRole === role.key
          ? computeEffectivePermissions(requested, adminUser.overrides.map((override) => ({
              key: override.permission.key,
              effect: override.effect,
            })))
          : adminUser.effectivePermissions;
      return hasPermissionInSet(effective, 'platform:permissions');
    });
    if (!retainsAdminAccess) {
      return fail(409, 'LAST_PERMISSION_ADMIN', 'يجب إبقاء صلاحية إدارة الصلاحيات لدى مسؤول منصة نشط واحد على الأقل');
    }

    const permissionRows = await prisma.permission.findMany({
      where: { key: { in: requested }, isActive: true, scope: 'PLATFORM' },
      select: { id: true, key: true },
    });
    if (permissionRows.length !== requested.length) {
      return fail(422, 'UNKNOWN_PERMISSION', 'تتضمن القائمة صلاحية غير مفعّلة');
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (permissionRows.length) {
        await tx.rolePermission.createMany({
          data: permissionRows.map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
        });
      }
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'permission.platform_role_updated',
      entity: 'Role',
      entityId: role.id,
      metadata: {
        roleKey: role.key,
        before: { permissions: currentKeys },
        after: { permissions: requested },
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    const roles = await loadPlatformRoles();
    const updated = roles.find((item) => item.id === role.id);
    return ok({
      key: role.key,
      permissions: updated
        ? updated.permissions.map((item) => item.permission.key).filter((permissionKey) =>
            PLATFORM_PERMISSION_KEYS.includes(permissionKey),
          )
        : requested,
    });
  } catch (error) {
    return handleError(error);
  }
}
