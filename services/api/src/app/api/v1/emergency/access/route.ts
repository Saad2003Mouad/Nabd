import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import {
  canReviewEmergencyAccess,
  EMERGENCY_ACCESS_MINUTES,
  EMERGENCY_SCOPE,
  loadEmergencyProfile,
} from '@/lib/emergency';

const schema = z.object({
  organizationPatientId: z.string().min(1),
  reason: z.string().trim().min(10, 'اذكر سبب الوصول الطارئ بوضوح').max(500),
});

/**
 * GET lists break-glass events. Reviewers get the organization log; everyone
 * else only sees their own access history. Clinical content is never returned
 * here.
 */
export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organizationId');

    if (organizationId) {
      if (!canReviewEmergencyAccess(user, organizationId)) {
        return fail(403, 'NOT_A_REVIEWER', 'مراجعة الوصول الطارئ متاحة لمدير المؤسسة فقط');
      }
      const items = await prisma.emergencyAccess.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          reason: true,
          scope: true,
          status: true,
          createdAt: true,
          expiresAt: true,
          reviewedAt: true,
          reviewNote: true,
          actor: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { id: true, name: true } },
          organizationPatient: {
            select: {
              fileNumber: true,
              patientProfile: { select: { user: { select: { name: true } } } },
            },
          },
        },
      });
      return ok({ items });
    }

    const items = await prisma.emergencyAccess.findMany({
      where: { actorUserId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        organizationId: true,
        reason: true,
        status: true,
        createdAt: true,
        expiresAt: true,
        reviewedAt: true,
        organizationPatient: {
          select: {
            fileNumber: true,
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
      },
    });
    return ok({ items });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    await enforceRateLimit({ key: `emergency:access:${user.id}`, limit: 8, windowMs: 10 * 60_000, failPolicy: 'closed' });
    const input = schema.parse(await readJson(request));

    const practice = await prisma.organizationPatient.findUnique({
      where: { id: input.organizationPatientId },
      select: {
        id: true,
        organizationId: true,
        patientProfileId: true,
        fileNumber: true,
        organization: { select: { name: true } },
      },
    });
    if (!practice) return fail(404, 'PATIENT_FILE_NOT_FOUND', 'ملف المريض غير موجود');

    let actorRole: string;
    if (user.doctorProfileId) {
      const doctor = await prisma.doctorProfile.findUnique({
        where: { id: user.doctorProfileId },
        select: {
          verificationStatus: true,
          organizations: {
            where: { organizationId: practice.organizationId, status: 'ACTIVE' },
            select: { id: true },
          },
        },
      });
      if (!doctor || doctor.verificationStatus !== 'VERIFIED' || !doctor.organizations.length) {
        return fail(403, 'NOT_ELIGIBLE', 'الوصول الطارئ متاح لطبيب موثّق يعمل في هذه المؤسسة');
      }
      actorRole = 'DOCTOR';
    } else {
      const membership = user.memberships.find(
        (item) => item.organizationId === practice.organizationId,
      );
      const isNurse = membership?.roles.some((role) => role === 'NURSE');
      const canReadClinical =
        membership?.permissions.includes('*') ||
        membership?.permissions.some((permission) => permission === 'clinical:read' || permission === 'clinical:*');
      if (!membership || !isNurse || !canReadClinical) {
        return fail(403, 'NOT_ELIGIBLE', 'الوصول الطارئ متاح للطبيب الموثّق أو التمريض المخوّل فقط');
      }
      actorRole = 'NURSE';
    }

    const profile = await loadEmergencyProfile(practice.id);
    if (!profile) return fail(404, 'PATIENT_FILE_NOT_FOUND', 'ملف المريض غير موجود');

    const expiresAt = new Date(Date.now() + EMERGENCY_ACCESS_MINUTES * 60_000);
    const access = await prisma.emergencyAccess.create({
      data: {
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        patientProfileId: practice.patientProfileId,
        actorUserId: user.id,
        actorRole,
        reason: input.reason,
        scope: [...EMERGENCY_SCOPE],
        expiresAt,
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent')?.slice(0, 500) ?? null,
      },
      select: { id: true, reason: true, scope: true, status: true, createdAt: true, expiresAt: true },
    });

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: 'emergency.access.granted',
      entity: 'EmergencyAccess',
      entityId: access.id,
      metadata: {
        organizationPatientId: practice.id,
        patientProfileId: practice.patientProfileId,
        fileNumber: practice.fileNumber,
        reason: input.reason,
        actorRole,
        scope: access.scope,
        expiresAt: expiresAt.toISOString(),
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    const reviewers = await prisma.membership.findMany({
      where: {
        organizationId: practice.organizationId,
        status: 'ACTIVE',
        userId: { not: user.id },
        roles: { some: { role: { key: { in: ['ORG_OWNER', 'ORG_ADMIN'] } } } },
      },
      select: { userId: true },
    });
    if (reviewers.length) {
      await prisma.notification.createMany({
        data: reviewers.map((reviewer) => ({
          userId: reviewer.userId,
          organizationId: practice.organizationId,
          type: 'EMERGENCY_ACCESS_REVIEW',
          title: 'وصول طارئ يحتاج مراجعة',
          body: `${user.name} فتح ملف ${practice.fileNumber} في ${practice.organization.name}. السبب: ${input.reason}`,
          data: { emergencyAccessId: access.id, organizationPatientId: practice.id },
        })),
      });
    }

    return ok({ access, profile }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
