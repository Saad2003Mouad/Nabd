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
import {
  listActivePlatformAdmins,
  loadPlatformRoles,
  platformOverrideState,
  platformUserEffectivePermissions,
} from '@/lib/rbac-admin';

const schema = z.object({
  grants: z.array(z.string().trim().min(1).max(80)).max(100),
  denies: z.array(z.string().trim().min(1).max(80)).max(100),
});

export async function PUT(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requirePlatformPermission(request, 'platform:permissions');
    const { userId } = await params;
    const input = schema.parse(await readJson(request));
    const actorMembership = admin.memberships.find((membership) => membership.organizationId === 'platform');
    const actorPermissions = actorMembership?.permissions ?? [];

    const grants = Array.from(new Set(input.grants));
    const denies = Array.from(new Set(input.denies));
    const conflict = grants.find((permission) => denies.includes(permission));
    if (conflict) {
      return fail(422, 'CONFLICTING_OVERRIDE', `لا يمكن منح الصلاحية "${conflict}" ومنعها في الوقت نفسه`);
    }
    const unknown = [...grants, ...denies].find((permission) => !PLATFORM_PERMISSION_KEYS.includes(permission));
    if (unknown) return fail(422, 'UNKNOWN_PERMISSION', `صلاحية غير صالحة: ${unknown}`);

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        platformRole: true,
        permissionOverrides: {
          include: { permission: { select: { key: true, scope: true, isActive: true } } },
        },
      },
    });
    if (!target || !target.platformRole) {
      return fail(404, 'NOT_FOUND', 'مستخدم إدارة المنصة غير موجود');
    }

    const roles = await loadPlatformRoles();
    const targetRole = roles.find((role) => role.key === target.platformRole);
    const currentEffective = platformUserEffectivePermissions(targetRole, target.permissionOverrides);
    const roleBasePermissions = targetRole
      ? targetRole.permissions
          .map((item) => item.permission.key)
          .filter((permission) => PLATFORM_PERMISSION_KEYS.includes(permission))
      : [];
    const overrides = [
      ...grants.map((key) => ({ key, effect: 'ALLOW' as const })),
      ...denies.map((key) => ({ key, effect: 'DENY' as const })),
    ];
    const nextEffective = computeEffectivePermissions(roleBasePermissions, overrides);

    const delegation = validateDelegatedPermissionChange({
      actorPermissions,
      targetCurrentPermissions: currentEffective,
      nextPermissions: nextEffective,
      assignableKeys: PLATFORM_PERMISSION_KEYS,
      requiredActorPermission: 'platform:permissions',
    });
    if (!delegation.ok) return fail(403, 'PERMISSION_DENIED', delegation.message);

    if (target.id === admin.id) {
      for (const critical of ['platform:read', 'platform:permissions']) {
        if (hasPermissionInSet(currentEffective, critical) && !hasPermissionInSet(nextEffective, critical)) {
          return fail(422, 'SELF_LOCKOUT', 'لا يمكن إزالة صلاحية أساسية من حسابك الحالي');
        }
      }
    }

    const activeAdmins = await listActivePlatformAdmins();
    const retainsAdminAccess = activeAdmins.some((adminUser) => {
      const effective = adminUser.id === target.id ? nextEffective : adminUser.effectivePermissions;
      return hasPermissionInSet(effective, 'platform:permissions');
    });
    if (!retainsAdminAccess) {
      return fail(409, 'LAST_PERMISSION_ADMIN', 'يجب إبقاء صلاحية إدارة الصلاحيات لدى مسؤول منصة نشط واحد على الأقل');
    }

    const permissionRows = await prisma.permission.findMany({
      where: { key: { in: [...grants, ...denies] }, isActive: true, scope: 'PLATFORM' },
      select: { id: true, key: true },
    });
    if (permissionRows.length !== new Set([...grants, ...denies]).size) {
      return fail(422, 'UNKNOWN_PERMISSION', 'تتضمن القائمة صلاحية غير مفعّلة');
    }
    const idByKey = new Map(permissionRows.map((permission) => [permission.key, permission.id]));
    const beforeOverrides = platformOverrideState(target.permissionOverrides);

    await prisma.$transaction(async (tx) => {
      await tx.userPermission.deleteMany({ where: { userId: target.id } });
      const rows = [
        ...grants.map((key) => ({ permissionId: idByKey.get(key)!, effect: 'ALLOW' as const, reason: 'platform_permission_console' })),
        ...denies.map((key) => ({ permissionId: idByKey.get(key)!, effect: 'DENY' as const, reason: 'platform_permission_console' })),
      ];
      if (rows.length) {
        await tx.userPermission.createMany({
          data: rows.map((row) => ({ ...row, userId: target.id })),
        });
      }
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'permission.platform_user_overrides_updated',
      entity: 'User',
      entityId: target.id,
      metadata: {
        targetPlatformRole: target.platformRole,
        before: {
          grants: beforeOverrides.grants,
          denies: beforeOverrides.denies,
          effectivePermissions: currentEffective,
        },
        after: { grants, denies, effectivePermissions: nextEffective },
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      userId: target.id,
      grants,
      denies,
      effectivePermissions: nextEffective,
    });
  } catch (error) {
    return handleError(error);
  }
}
