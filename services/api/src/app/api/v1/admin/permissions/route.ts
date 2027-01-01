import { requirePlatformPermission, hasPermissionInSet } from '@nabd/auth';
import { prisma } from '@nabd/db';
import { ok, handleError } from '@/lib/http';
import {
  loadPlatformRoles,
  platformOverrideState,
  platformPermissionCatalog,
  platformUserEffectivePermissions,
  serializePlatformRole,
} from '@/lib/rbac-admin';

export async function GET(request: Request) {
  try {
    const admin = await requirePlatformPermission(request, 'platform:permissions');
    const actorMembership = admin.memberships.find((membership) => membership.organizationId === 'platform');
    const actorPermissions = actorMembership?.permissions ?? [];

    const [roles, users] = await Promise.all([
      loadPlatformRoles(),
      prisma.user.findMany({
        where: { platformRole: { not: null } },
        orderBy: { name: 'asc' },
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
      }),
    ]);

    const roleByKey = new Map(roles.map((role) => [role.key, role]));
    const serializedRoles = roles.map((role) => {
      const serialized = serializePlatformRole(role);
      return {
        ...serialized,
        editable: serialized.permissions.every((key) => hasPermissionInSet(actorPermissions, key)),
      };
    });

    const serializedUsers = users.map((user) => {
      const role = user.platformRole ? roleByKey.get(user.platformRole) : undefined;
      const overrides = platformOverrideState(user.permissionOverrides);
      const effectivePermissions = platformUserEffectivePermissions(role, user.permissionOverrides);
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        platformRole: user.platformRole,
        roleNameAr: role?.name ?? user.platformRole,
        grants: overrides.grants,
        denies: overrides.denies,
        effectivePermissions,
        isSelf: user.id === admin.id,
        editable: effectivePermissions.every((key) => hasPermissionInSet(actorPermissions, key)),
      };
    });

    return ok({
      permissions: platformPermissionCatalog(),
      roles: serializedRoles,
      users: serializedUsers,
      actor: {
        id: admin.id,
        platformRole: admin.platformRole,
        permissions: actorPermissions,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
