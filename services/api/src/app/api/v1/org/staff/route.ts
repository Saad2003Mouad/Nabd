import { prisma } from '@nabd/db';
import { getTenantContext, hasPermissionInSet } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import {
  generateInviteToken,
  loadOrganizationRoles,
  membershipInclude,
  organizationPermissionCatalog,
  serializeOrgRole,
  serializeStaffMember,
  staffInviteUrl,
  validateOrgOverridesInput,
  validateRoleAssignment,
} from '@/lib/rbac-admin';

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(180),
  name: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().max(120).optional(),
  roleKeys: z.array(z.string().trim().min(1).max(64)).min(1).max(12),
  grants: z.array(z.string().trim().min(1).max(80)).max(120).optional(),
  denies: z.array(z.string().trim().min(1).max(80)).max(120).optional(),
});

async function overrideRows(grants: string[], denies: string[]) {
  const keys = [...new Set([...grants, ...denies])];
  if (!keys.length) return [];
  const permissions = await prisma.permission.findMany({
    where: { key: { in: keys }, isActive: true },
    select: { id: true, key: true },
  });
  const byKey = new Map(permissions.map((permission) => [permission.key, permission.id]));
  const rows: Array<{ permissionId: string; effect: 'ALLOW' | 'DENY'; reason: string }> = [];
  for (const key of grants) {
    const permissionId = byKey.get(key);
    if (!permissionId) throw new Error(`UNKNOWN_PERMISSION:${key}`);
    rows.push({ permissionId, effect: 'ALLOW', reason: 'org_staff_override' });
  }
  for (const key of denies) {
    const permissionId = byKey.get(key);
    if (!permissionId) throw new Error(`UNKNOWN_PERMISSION:${key}`);
    rows.push({ permissionId, effect: 'DENY', reason: 'org_staff_override' });
  }
  return rows;
}

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'staff:read');
    const [memberships, roles] = await Promise.all([
      prisma.membership.findMany({
        where: { organizationId: tenant.organizationId },
        orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
        include: membershipInclude,
      }),
      loadOrganizationRoles(tenant.organizationId),
    ]);

    const actorIsOwner = tenant.roleKeys.includes('ORG_OWNER');
    const members = memberships.map((membership) =>
      serializeStaffMember(membership, {
        actorMembershipId: tenant.membershipId,
        actorPermissions: tenant.permissions,
        actorIsOwner,
      }),
    );

    return ok({
      members,
      roles: roles.map((role) => serializeOrgRole(role, tenant.permissions)),
      permissions: organizationPermissionCatalog(),
      actor: {
        membershipId: tenant.membershipId,
        userId: tenant.user.id,
        isOwner: actorIsOwner,
        permissions: tenant.permissions,
        canWrite: hasPermissionInSet(tenant.permissions, 'staff:write'),
        canManagePermissions: hasPermissionInSet(tenant.permissions, 'staff:permissions'),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'staff:write');
    const input = createSchema.parse(await readJson(request));
    const roles = await loadOrganizationRoles(tenant.organizationId);
    const assignment = validateRoleAssignment({
      roleKeys: input.roleKeys,
      roles,
      actorRoleKeys: tenant.roleKeys,
      actorPermissions: tenant.permissions,
    });
    if (!assignment.ok) {
      return fail(403, 'PERMISSION_DENIED', assignment.message);
    }

    const grants = input.grants ?? [];
    const denies = input.denies ?? [];
    const hasOverrides = grants.length > 0 || denies.length > 0;
    const overrideResult = validateOrgOverridesInput({
      grants,
      denies,
      actorPermissions: tenant.permissions,
      roleBasePermissions: assignment.basePermissions,
      requiredActorPermission: hasOverrides ? 'staff:permissions' : 'staff:write',
    });
    if (!overrideResult.ok) {
      return fail(403, 'PERMISSION_DENIED', overrideResult.message);
    }
    const overrideCreate = await overrideRows(overrideResult.grants, overrideResult.denies);
    const roleIds = assignment.selected.map((role) => role.id);

    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, status: true, name: true },
    });

    if (existingUser) {
      const existingMembership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: existingUser.id,
            organizationId: tenant.organizationId,
          },
        },
        select: { id: true, status: true },
      });
      if (existingMembership) {
        return fail(409, 'MEMBERSHIP_EXISTS', 'هذا المستخدم عضو في المؤسسة بالفعل', {
          membershipStatus: existingMembership.status,
        });
      }
      if (existingUser.status === 'SUSPENDED' || existingUser.status === 'DISABLED') {
        return fail(409, 'USER_INACTIVE', 'حساب المستخدم موقوف أو معطل ولا يمكن إضافته');
      }
    }

    const joinImmediately = Boolean(existingUser && existingUser.status === 'ACTIVE');

    if (joinImmediately && existingUser) {
      const membership = await prisma.membership.create({
        data: {
          userId: existingUser.id,
          organizationId: tenant.organizationId,
          status: 'ACTIVE',
          title: input.title || null,
          invitedById: tenant.user.id,
          invitedAt: new Date(),
          joinedAt: new Date(),
          roles: { create: roleIds.map((roleId) => ({ roleId })) },
          permissionOverrides: { create: overrideCreate },
        },
        include: membershipInclude,
      });

      await writeAudit({
        organizationId: tenant.organizationId,
        actorUserId: tenant.user.id,
        action: 'staff.added',
        entity: 'Membership',
        entityId: membership.id,
        metadata: {
          userId: membership.userId,
          roleKeys: assignment.roleKeys,
          grants: overrideResult.grants,
          denies: overrideResult.denies,
          effectivePermissions: overrideResult.effective,
          joinedNow: true,
        },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok(
        {
          member: serializeStaffMember(membership, {
            actorMembershipId: tenant.membershipId,
            actorPermissions: tenant.permissions,
            actorIsOwner: tenant.roleKeys.includes('ORG_OWNER'),
          }),
          joinedNow: true,
          inviteUrl: null,
          inviteToken: null,
          inviteExpiresAt: null,
        },
        { status: 201 },
      );
    }

    const invite = generateInviteToken();
    const fallbackName = input.name || input.email.split('@')[0] || input.email;
    const membership = await prisma.$transaction(async (tx) => {
      const user = existingUser
        ? existingUser
        : await tx.user.create({
            data: {
              email: input.email,
              name: fallbackName,
              status: 'INVITED',
              locale: 'ar',
            },
            select: { id: true },
          });
      return tx.membership.create({
        data: {
          userId: user.id,
          organizationId: tenant.organizationId,
          status: 'INVITED',
          title: input.title || null,
          invitedById: tenant.user.id,
          invitedAt: new Date(),
          inviteTokenHash: invite.hash,
          inviteExpiresAt: invite.expiresAt,
          roles: { create: roleIds.map((roleId) => ({ roleId })) },
          permissionOverrides: { create: overrideCreate },
        },
        include: membershipInclude,
      });
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'staff.invited',
      entity: 'Membership',
      entityId: membership.id,
      metadata: {
        userId: membership.userId,
        roleKeys: assignment.roleKeys,
        grants: overrideResult.grants,
        denies: overrideResult.denies,
        effectivePermissions: overrideResult.effective,
        joinedNow: false,
        inviteExpiresAt: invite.expiresAt.toISOString(),
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(
      {
        member: serializeStaffMember(membership, {
          actorMembershipId: tenant.membershipId,
          actorPermissions: tenant.permissions,
          actorIsOwner: tenant.roleKeys.includes('ORG_OWNER'),
        }),
        joinedNow: false,
        inviteUrl: staffInviteUrl(request, invite.token),
        inviteToken: invite.token,
        inviteExpiresAt: invite.expiresAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('UNKNOWN_PERMISSION:')) {
      return fail(422, 'UNKNOWN_PERMISSION', 'تتضمن الصلاحيات المطلوبة مفتاحًا غير معروف');
    }
    return handleError(error);
  }
}
