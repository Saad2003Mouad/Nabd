import { prisma } from '@nabd/db';
import {
  computeEffectivePermissions,
  getTenantContext,
  hasPermissionInSet,
} from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import {
  assertTargetWithinDelegation,
  countOtherActiveOwners,
  generateInviteToken,
  loadOrganizationRoles,
  membershipInclude,
  membershipPermissionState,
  rolePermissionKeys,
  serializeStaffMember,
  staffInviteUrl,
  validateOrgOverridesInput,
  validateRoleAssignment,
} from '@/lib/rbac-admin';

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('UPDATE_PROFILE'),
    title: z.string().trim().max(120).nullable().optional(),
    employeeCode: z.string().trim().max(60).nullable().optional(),
  }),
  z.object({
    action: z.literal('SET_ROLES'),
    roleKeys: z.array(z.string().trim().min(1).max(64)).min(1).max(12),
  }),
  z.object({
    action: z.literal('SET_OVERRIDES'),
    grants: z.array(z.string().trim().min(1).max(80)).max(120),
    denies: z.array(z.string().trim().min(1).max(80)).max(120),
  }),
  z.object({ action: z.literal('SUSPEND'), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal('REACTIVATE') }),
  z.object({ action: z.literal('END'), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal('RESEND_INVITE') }),
]);

function requiredPermissionFor(action: z.infer<typeof schema>['action']) {
  if (action === 'SET_ROLES' || action === 'SET_OVERRIDES') return 'staff:permissions';
  return 'staff:write';
}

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
    if (!permissionId) return null;
    rows.push({ permissionId, effect: 'ALLOW', reason: 'org_staff_override' });
  }
  for (const key of denies) {
    const permissionId = byKey.get(key);
    if (!permissionId) return null;
    rows.push({ permissionId, effect: 'DENY', reason: 'org_staff_override' });
  }
  return rows;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    const tenant = await getTenantContext(request);
    const requiredPermission = requiredPermissionFor(input.action);
    if (!hasPermissionInSet(tenant.permissions, requiredPermission)) {
      return fail(403, 'PERMISSION_DENIED', 'لا تملك الصلاحية المطلوبة لتنفيذ هذا الإجراء');
    }

    const target = await prisma.membership.findFirst({
      where: { id, organizationId: tenant.organizationId },
      include: membershipInclude,
    });
    if (!target) return fail(404, 'NOT_FOUND', 'عضو الفريق غير موجود');

    const actorIsOwner = tenant.roleKeys.includes('ORG_OWNER');
    const serialize = (membership: typeof target) =>
      serializeStaffMember(membership, {
        actorMembershipId: tenant.membershipId,
        actorPermissions: tenant.permissions,
        actorIsOwner,
      });
    const before = membershipPermissionState(target);
    const targetIsOwner = before.roleKeys.includes('ORG_OWNER');
    const isSelf = target.id === tenant.membershipId;

    if (targetIsOwner && !actorIsOwner) {
      return fail(403, 'PERMISSION_DENIED', 'تعديل عضو يحمل دور مالك المؤسسة متاح لمالك المؤسسة فقط');
    }
    if (isSelf && input.action !== 'UPDATE_PROFILE') {
      return fail(422, 'SELF_ACTION_FORBIDDEN', 'لا يمكنك تعديل أدوارك أو صلاحياتك أو حالتك بنفسك');
    }
    if (target.status === 'ENDED' && input.action !== 'REACTIVATE') {
      return fail(409, 'MEMBERSHIP_ENDED', 'عضوية هذا المستخدم مؤرشفة. أعد تفعيلها أولًا إن لزم.');
    }

    const auditBase = {
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      entity: 'Membership',
      entityId: target.id,
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    };

    if (input.action === 'UPDATE_PROFILE') {
      const updated = await prisma.membership.update({
        where: { id: target.id },
        data: {
          ...(input.title !== undefined ? { title: input.title || null } : {}),
          ...(input.employeeCode !== undefined ? { employeeCode: input.employeeCode || null } : {}),
        },
        include: membershipInclude,
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.profile_updated',
        metadata: {
          before: { title: target.title, employeeCode: target.employeeCode },
          after: { title: updated.title, employeeCode: updated.employeeCode },
        },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'SET_ROLES') {
      if (target.status === 'ENDED') return fail(409, 'MEMBERSHIP_ENDED', 'لا يمكن تعديل أدوار عضوية مؤرشفة');
      const roles = await loadOrganizationRoles(tenant.organizationId);
      const assignment = validateRoleAssignment({
        roleKeys: input.roleKeys,
        roles,
        actorRoleKeys: tenant.roleKeys,
        actorPermissions: tenant.permissions,
      });
      if (!assignment.ok) return fail(403, 'PERMISSION_DENIED', assignment.message);

      const nextRoleKeys = assignment.roleKeys;
      const nextIsOwner = nextRoleKeys.includes('ORG_OWNER');
      if ((targetIsOwner || nextIsOwner) && !actorIsOwner) {
        return fail(403, 'PERMISSION_DENIED', 'تعيين أو إزالة دور مالك المؤسسة متاح لمالك المؤسسة فقط');
      }
      if (targetIsOwner && !nextIsOwner && target.status === 'ACTIVE') {
        const otherOwners = await countOtherActiveOwners(tenant.organizationId, target.id);
        if (otherOwners === 0) {
          return fail(409, 'LAST_OWNER', 'لا يمكن إزالة دور آخر مالك نشط للمؤسسة');
        }
      }

      const nextEffective = computeEffectivePermissions(assignment.basePermissions, [
        ...before.grants.map((key) => ({ key, effect: 'ALLOW' as const })),
        ...before.denies.map((key) => ({ key, effect: 'DENY' as const })),
      ]);
      const delegation = await assertTargetWithinDelegation({
        actorPermissions: tenant.permissions,
        target,
        requiredActorPermission: 'staff:permissions',
        nextPermissions: nextEffective,
      });
      if (!delegation.ok) return fail(403, 'PERMISSION_DENIED', delegation.message);

      const updated = await prisma.$transaction(async (tx) => {
        await tx.membershipRole.deleteMany({ where: { membershipId: target.id } });
        await tx.membershipRole.createMany({
          data: assignment.selected.map((role) => ({ membershipId: target.id, roleId: role.id })),
        });
        return tx.membership.findUniqueOrThrow({
          where: { id: target.id },
          include: membershipInclude,
        });
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.roles_updated',
        metadata: {
          before: { roleKeys: before.roleKeys, effectivePermissions: before.effectivePermissions },
          after: { roleKeys: nextRoleKeys, effectivePermissions: nextEffective },
        },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'SET_OVERRIDES') {
      if (target.status === 'ENDED') return fail(409, 'MEMBERSHIP_ENDED', 'لا يمكن تعديل صلاحيات عضوية مؤرشفة');
      const roleBasePermissions = target.roles.flatMap((item) => rolePermissionKeys(item.role));
      const overrideResult = validateOrgOverridesInput({
        grants: input.grants,
        denies: input.denies,
        actorPermissions: tenant.permissions,
        roleBasePermissions,
        requiredActorPermission: 'staff:permissions',
      });
      if (!overrideResult.ok) return fail(403, 'PERMISSION_DENIED', overrideResult.message);

      const delegation = await assertTargetWithinDelegation({
        actorPermissions: tenant.permissions,
        target,
        requiredActorPermission: 'staff:permissions',
        nextPermissions: overrideResult.effective,
      });
      if (!delegation.ok) return fail(403, 'PERMISSION_DENIED', delegation.message);

      const rows = await overrideRows(overrideResult.grants, overrideResult.denies);
      if (!rows) return fail(422, 'UNKNOWN_PERMISSION', 'تتضمن الصلاحيات المطلوبة مفتاحًا غير معروف');

      const updated = await prisma.$transaction(async (tx) => {
        await tx.membershipPermission.deleteMany({ where: { membershipId: target.id } });
        if (rows.length) {
          await tx.membershipPermission.createMany({
            data: rows.map((row) => ({ ...row, membershipId: target.id })),
          });
        }
        return tx.membership.findUniqueOrThrow({
          where: { id: target.id },
          include: membershipInclude,
        });
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.overrides_updated',
        metadata: {
          before: {
            grants: before.grants,
            denies: before.denies,
            effectivePermissions: before.effectivePermissions,
          },
          after: {
            grants: overrideResult.grants,
            denies: overrideResult.denies,
            effectivePermissions: overrideResult.effective,
          },
        },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'SUSPEND') {
      if (target.status !== 'ACTIVE') return fail(409, 'INVALID_STATE', 'لا يمكن إيقاف عضوية غير نشطة');
      if (targetIsOwner) {
        const otherOwners = await countOtherActiveOwners(tenant.organizationId, target.id);
        if (otherOwners === 0) return fail(409, 'LAST_OWNER', 'لا يمكن إيقاف آخر مالك نشط للمؤسسة');
      }
      const updated = await prisma.membership.update({
        where: { id: target.id },
        data: { status: 'SUSPENDED' },
        include: membershipInclude,
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.suspended',
        metadata: { before: { status: target.status }, after: { status: updated.status }, note: input.note ?? null },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'REACTIVATE') {
      if (target.status !== 'SUSPENDED' && target.status !== 'ENDED') {
        return fail(409, 'INVALID_STATE', 'العضوية نشطة أو بانتظار الدعوة بالفعل');
      }
      if (target.user.status !== 'ACTIVE') {
        return fail(409, 'USER_INACTIVE', 'حساب المستخدم غير نشط؛ أعد الدعوة بدلًا من إعادة التفعيل');
      }
      if (target.roles.length === 0) {
        return fail(422, 'ROLE_REQUIRED', 'عيّن دورًا للعضو قبل إعادة التفعيل');
      }
      const updated = await prisma.membership.update({
        where: { id: target.id },
        data: {
          status: 'ACTIVE',
          joinedAt: target.joinedAt ?? new Date(),
          endedAt: null,
          inviteTokenHash: null,
          inviteExpiresAt: null,
        },
        include: membershipInclude,
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.reactivated',
        metadata: { before: { status: target.status }, after: { status: updated.status } },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'END') {
      if (target.status === 'ENDED') return fail(409, 'INVALID_STATE', 'العضوية مؤرشفة بالفعل');
      if (targetIsOwner && target.status === 'ACTIVE') {
        const otherOwners = await countOtherActiveOwners(tenant.organizationId, target.id);
        if (otherOwners === 0) return fail(409, 'LAST_OWNER', 'لا يمكن أرشفة آخر مالك نشط للمؤسسة');
      }
      const updated = await prisma.membership.update({
        where: { id: target.id },
        data: {
          status: 'ENDED',
          endedAt: new Date(),
          inviteTokenHash: null,
          inviteExpiresAt: null,
        },
        include: membershipInclude,
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.ended',
        metadata: { before: { status: target.status }, after: { status: updated.status }, note: input.note ?? null },
      });
      return ok({ member: serialize(updated) });
    }

    if (input.action === 'RESEND_INVITE') {
      if (target.status !== 'INVITED') {
        return fail(409, 'INVALID_STATE', 'إعادة إرسال الدعوة متاحة للدعوات المعلقة فقط');
      }
      const invite = generateInviteToken();
      const updated = await prisma.membership.update({
        where: { id: target.id },
        data: { inviteTokenHash: invite.hash, inviteExpiresAt: invite.expiresAt, invitedAt: new Date() },
        include: membershipInclude,
      });
      await writeAudit({
        ...auditBase,
        action: 'staff.invite_reissued',
        metadata: { userId: target.userId, inviteExpiresAt: invite.expiresAt.toISOString() },
      });
      return ok({
        member: serialize(updated),
        inviteUrl: staffInviteUrl(request, invite.token),
        inviteToken: invite.token,
        inviteExpiresAt: invite.expiresAt.toISOString(),
      });
    }

    return fail(422, 'UNSUPPORTED_ACTION', 'إجراء غير مدعوم');
  } catch (error) {
    return handleError(error);
  }
}

