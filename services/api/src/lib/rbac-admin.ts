import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@nabd/db';
import {
  computeEffectivePermissions,
  hasPermissionInSet,
  validateDelegatedPermissionChange,
} from '@nabd/auth';
import {
  ORGANIZATION_PERMISSION_KEYS,
  ORGANIZATION_ROLE_LABELS,
  PERMISSION_CATALOG,
  PLATFORM_PERMISSION_KEYS,
  PLATFORM_ROLE_LABELS,
  getPermissionDefinition,
} from '@nabd/contracts';

export const ORG_SCOPE_KEYS = new Set(ORGANIZATION_PERMISSION_KEYS);
export const PLATFORM_SCOPE_KEYS = new Set(PLATFORM_PERMISSION_KEYS);
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashInviteToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function generateInviteToken() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    hash: hashInviteToken(token),
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  };
}

export function appBaseUrl(request: Request) {
  const configured = process.env.NABD_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const origin = request.headers.get('origin');
  if (origin) return origin.replace(/\/$/, '');
  return 'http://localhost:3000';
}

export function staffInviteUrl(request: Request, token: string) {
  return `${appBaseUrl(request)}/staff-invite/${encodeURIComponent(token)}`;
}

export function organizationPermissionCatalog() {
  return PERMISSION_CATALOG.filter(
    (permission) => permission.isActive && ORG_SCOPE_KEYS.has(permission.key),
  ).map((permission) => ({
    key: permission.key,
    module: permission.module,
    nameAr: permission.nameAr,
    nameEn: permission.nameEn,
    description: permission.description,
    sensitivity: permission.sensitivity,
  }));
}

export function platformPermissionCatalog() {
  return PERMISSION_CATALOG.filter(
    (permission) => permission.isActive && PLATFORM_SCOPE_KEYS.has(permission.key),
  ).map((permission) => ({
    key: permission.key,
    module: permission.module,
    nameAr: permission.nameAr,
    nameEn: permission.nameEn,
    description: permission.description,
    sensitivity: permission.sensitivity,
  }));
}

const ORG_ROLE_PERMISSION_SCOPES: Array<'ORGANIZATION' | 'CLINICAL'> = ['ORGANIZATION', 'CLINICAL'];

export const orgRoleInclude = {
  permissions: {
    where: {
      permission: { isActive: true, scope: { in: ORG_ROLE_PERMISSION_SCOPES } },
    },
    include: { permission: { select: { key: true } } },
  },
};

export const membershipInclude = {
  user: { select: { id: true, name: true, email: true, phone: true, status: true } },
  roles: {
    include: {
      role: {
        include: orgRoleInclude,
      },
    },
  },
  permissionOverrides: {
    include: {
      permission: { select: { key: true, scope: true, isActive: true } },
    },
  },
};

type RoleWithPermissions = {
  id: string;
  key: string;
  name: string;
  isSystem: boolean;
  permissions: Array<{ permission: { key: string } }>;
};

type MembershipWithRbac = {
  id: string;
  userId: string;
  organizationId: string;
  status: string;
  title: string | null;
  employeeCode: string | null;
  invitedAt: Date | null;
  inviteExpiresAt: Date | null;
  joinedAt: Date | null;
  endedAt: Date | null;
  createdAt: Date;
  user: { id: string; name: string; email: string; phone: string | null; status: string };
  roles: Array<{ role: RoleWithPermissions }>;
  permissionOverrides: Array<{
    effect: string;
    permission: { key: string; scope: string; isActive: boolean };
  }>;
};

export function rolePermissionKeys(role: RoleWithPermissions) {
  return role.permissions
    .map((item) => item.permission.key)
    .filter((key) => ORG_SCOPE_KEYS.has(key));
}

export function membershipPermissionState(membership: MembershipWithRbac) {
  const roleKeys = membership.roles.map((item) => item.role.key);
  const rolePermissions = membership.roles.flatMap((item) => rolePermissionKeys(item.role));
  const overrides = membership.permissionOverrides
    .filter(
      (override) =>
        override.permission.isActive &&
        ORG_SCOPE_KEYS.has(override.permission.key),
    )
    .map((override) => ({ key: override.permission.key, effect: override.effect }));
  return {
    roleKeys,
    grants: overrides.filter((override) => override.effect === 'ALLOW').map((override) => override.key),
    denies: overrides.filter((override) => override.effect === 'DENY').map((override) => override.key),
    effectivePermissions: computeEffectivePermissions(rolePermissions, overrides),
  };
}

export function serializeOrgRole(role: RoleWithPermissions, actorPermissions: readonly string[]) {
  const permissionKeys = rolePermissionKeys(role);
  const label = ORGANIZATION_ROLE_LABELS[role.key];
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    nameAr: label?.ar ?? role.name,
    nameEn: label?.en ?? role.key,
    isSystem: role.isSystem,
    isOwnerRole: role.key === 'ORG_OWNER',
    permissions: permissionKeys,
    assignable: permissionKeys.every((key) => hasPermissionInSet(actorPermissions, key)),
  };
}

export function serializeOrgRolePublic(role: RoleWithPermissions) {
  const label = ORGANIZATION_ROLE_LABELS[role.key];
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    nameAr: label?.ar ?? role.name,
    nameEn: label?.en ?? role.key,
    isSystem: role.isSystem,
    isOwnerRole: role.key === 'ORG_OWNER',
    permissions: rolePermissionKeys(role),
  };
}

export function serializePlatformRole(role: RoleWithPermissions) {
  const label = PLATFORM_ROLE_LABELS[role.key];
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    nameAr: label?.ar ?? role.name,
    nameEn: label?.en ?? role.key,
    isSystem: role.isSystem,
    permissions: role.permissions
      .map((item) => item.permission.key)
      .filter((key) => PLATFORM_SCOPE_KEYS.has(key)),
  };
}

export function serializeStaffMember(
  membership: MembershipWithRbac,
  context: {
    actorMembershipId: string;
    actorPermissions: readonly string[];
    actorIsOwner: boolean;
  },
) {
  const state = membershipPermissionState(membership);
  const targetIsOwner = state.roleKeys.includes('ORG_OWNER');
  const isSelf = membership.id === context.actorMembershipId;
  const withinAuthority = state.effectivePermissions.every((key) =>
    hasPermissionInSet(context.actorPermissions, key),
  );
  const ownerRule = !targetIsOwner || context.actorIsOwner;
  const canModify = withinAuthority && ownerRule;
  return {
    id: membership.id,
    userId: membership.userId,
    status: membership.status,
    title: membership.title,
    employeeCode: membership.employeeCode,
    invitedAt: membership.invitedAt,
    inviteExpiresAt: membership.inviteExpiresAt,
    joinedAt: membership.joinedAt,
    endedAt: membership.endedAt,
    createdAt: membership.createdAt,
    isSelf,
    isOwner: targetIsOwner,
    canModify,
    canEditAccess: canModify && !isSelf,
    user: membership.user,
    roles: membership.roles.map((item) => serializeOrgRolePublic(item.role)),
    roleKeys: state.roleKeys,
    grants: state.grants,
    denies: state.denies,
    effectivePermissions: state.effectivePermissions,
  };
}

export async function loadOrganizationRoles(organizationId: string) {
  return prisma.role.findMany({
    where: { organizationId },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    include: orgRoleInclude,
  });
}

export async function loadMembershipForTenant(membershipId: string, organizationId: string) {
  return prisma.membership.findFirst({
    where: { id: membershipId, organizationId },
    include: membershipInclude,
  });
}

export function validateOrgOverridesInput(input: {
  grants?: string[];
  denies?: string[];
  actorPermissions: readonly string[];
  roleBasePermissions: readonly string[];
  requiredActorPermission?: string;
}): { ok: true; grants: string[]; denies: string[]; effective: string[] } | { ok: false; message: string } {
  const grants = Array.from(new Set(input.grants ?? [])).filter(Boolean);
  const denies = Array.from(new Set(input.denies ?? [])).filter(Boolean);
  for (const key of [...grants, ...denies]) {
    if (!ORG_SCOPE_KEYS.has(key)) {
      return { ok: false, message: `صلاحية غير صالحة: ${key}` };
    }
  }
  const conflict = grants.find((key) => denies.includes(key));
  if (conflict) {
    return { ok: false, message: `لا يمكن منح الصلاحية "${conflict}" ومنعها في الوقت نفسه` };
  }
  const effective = computeEffectivePermissions(input.roleBasePermissions, [
    ...grants.map((key) => ({ key, effect: 'ALLOW' })),
    ...denies.map((key) => ({ key, effect: 'DENY' })),
  ]);
  const delegation = validateDelegatedPermissionChange({
    actorPermissions: input.actorPermissions,
    targetCurrentPermissions: [],
    nextPermissions: effective,
    assignableKeys: ORGANIZATION_PERMISSION_KEYS,
    requiredActorPermission: input.requiredActorPermission ?? 'staff:permissions',
  });
  if (!delegation.ok) {
    return { ok: false, message: 'لا يمكن منح صلاحيات تتجاوز صلاحياتك الحالية' };
  }
  return { ok: true, grants, denies, effective };
}

export function validateRoleAssignment(input: {
  roleKeys: string[];
  roles: RoleWithPermissions[];
  actorRoleKeys: readonly string[];
  actorPermissions: readonly string[];
}) {
  const uniqueRoleKeys = Array.from(new Set(input.roleKeys)).filter(Boolean);
  if (!uniqueRoleKeys.length) return { ok: false as const, message: 'اختر دورًا واحدًا على الأقل' };
  const roleByKey = new Map(input.roles.map((role) => [role.key, role]));
  const actorIsOwner = input.actorRoleKeys.includes('ORG_OWNER');
  const selected: RoleWithPermissions[] = [];
  for (const key of uniqueRoleKeys) {
    const role = roleByKey.get(key);
    if (!role) return { ok: false as const, message: `الدور غير موجود: ${key}` };
    if (key === 'ORG_OWNER' && !actorIsOwner) {
      return { ok: false as const, message: 'تعيين دور مالك المؤسسة متاح لمالك المؤسسة فقط' };
    }
    selected.push(role);
  }
  const rolePermissions = selected.flatMap((role) => rolePermissionKeys(role));
  const missing = rolePermissions.find((key) => !hasPermissionInSet(input.actorPermissions, key));
  if (missing) {
    return { ok: false as const, message: 'لا يمكنك تعيين دور يتضمن صلاحيات لا تملكها' };
  }
  return {
    ok: true as const,
    roleKeys: uniqueRoleKeys,
    selected,
    basePermissions: computeEffectivePermissions(rolePermissions),
  };
}

export async function assertTargetWithinDelegation(input: {
  actorPermissions: readonly string[];
  target: MembershipWithRbac;
  requiredActorPermission: string;
  nextPermissions: string[];
}) {
  const targetState = membershipPermissionState(input.target);
  const result = validateDelegatedPermissionChange({
    actorPermissions: input.actorPermissions,
    targetCurrentPermissions: targetState.effectivePermissions,
    nextPermissions: input.nextPermissions,
    assignableKeys: ORGANIZATION_PERMISSION_KEYS,
    requiredActorPermission: input.requiredActorPermission,
  });
  return result;
}

export async function countOtherActiveOwners(organizationId: string, excludeMembershipId: string) {
  return prisma.membership.count({
    where: {
      organizationId,
      status: 'ACTIVE',
      id: { not: excludeMembershipId },
      roles: { some: { role: { key: 'ORG_OWNER' } } },
    },
  });
}

export function permissionMetadata(key: string) {
  return getPermissionDefinition(key);
}

export async function loadPlatformRoles() {
  return prisma.role.findMany({
    where: { organizationId: null },
    orderBy: { key: 'asc' },
    include: {
      permissions: {
        where: { permission: { isActive: true, scope: 'PLATFORM' } },
        include: { permission: { select: { key: true } } },
      },
    },
  });
}

export async function loadPlatformUserPermissions(userId: string) {
  return prisma.userPermission.findMany({
    where: { userId },
    include: { permission: { select: { key: true, scope: true, isActive: true } } },
  });
}

export function platformUserEffectivePermissions(
  role: RoleWithPermissions | null | undefined,
  overrides: Array<{ effect: string; permission: { key: string; isActive: boolean; scope: string } }>,
) {
  const rolePermissions = role
    ? role.permissions
        .map((item) => item.permission.key)
        .filter((key) => PLATFORM_SCOPE_KEYS.has(key))
    : [];
  const effectiveOverrides = overrides
    .filter(
      (override) =>
        override.permission.isActive && PLATFORM_SCOPE_KEYS.has(override.permission.key),
    )
    .map((override) => ({ key: override.permission.key, effect: override.effect }));
  return computeEffectivePermissions(rolePermissions, effectiveOverrides);
}

export function platformOverrideState(
  overrides: Array<{ effect: string; permission: { key: string; isActive: boolean; scope: string } }>,
) {
  const active = overrides.filter(
    (override) =>
      override.permission.isActive && PLATFORM_SCOPE_KEYS.has(override.permission.key),
  );
  return {
    grants: active.filter((override) => override.effect === 'ALLOW').map((override) => override.permission.key),
    denies: active.filter((override) => override.effect === 'DENY').map((override) => override.permission.key),
  };
}

export async function listActivePlatformAdmins() {
  const [roles, users] = await Promise.all([
    loadPlatformRoles(),
    prisma.user.findMany({
      where: { platformRole: { not: null }, status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        permissionOverrides: {
          where: { permission: { isActive: true, scope: 'PLATFORM' } },
          include: { permission: { select: { key: true, scope: true, isActive: true } } },
        },
      },
    }),
  ]);
  const roleByKey = new Map(roles.map((role) => [role.key, role]));
  return users.map((user) => {
    const role = user.platformRole ? roleByKey.get(user.platformRole) : undefined;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      platformRole: user.platformRole,
      role,
      overrides: user.permissionOverrides,
      effectivePermissions: platformUserEffectivePermissions(role, user.permissionOverrides),
    };
  });
}
