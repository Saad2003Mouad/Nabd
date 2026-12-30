import { prisma, Prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { requireDoctorPatientPractice } from '@/lib/clinical';
import { requireActiveUser } from '@/lib/storage/authorization';

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const conversations = await prisma.conversation.findMany({
      where: { participants: { some: { userId: user.id } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { id: true, name: true, slug: true, timezone: true } },
        organizationPatient: {
          select: {
            id: true,
            fileNumber: true,
            patientProfile: { select: { user: { select: { id: true, name: true } } } },
          },
        },
        participants: { include: { user: { select: { id: true, name: true } } } },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          include: {
            sender: { select: { id: true, name: true } },
            files: {
              where: { OR: [{ data: { not: null } }, { fileObject: { is: { status: 'READY' } } }] },
              select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
            },
          },
        },
      },
    });
    return ok({ items: conversations });
  } catch (error) {
    return handleError(error);
  }
}

const schema = z.object({
  organizationPatientId: z.string().min(1),
  doctorProfileId: z.string().min(1).optional(),
  participantUserId: z.string().min(1).optional(),
  mode: z.enum(['patient', 'internal']).default('patient'),
  subject: z.string().trim().max(160).optional(),
  body: z.string().trim().min(1).max(4000).optional(),
});

const conversationInclude: Prisma.ConversationInclude = {
  organization: { select: { id: true, name: true, slug: true, timezone: true } },
  organizationPatient: {
    select: {
      id: true,
      fileNumber: true,
      patientProfileId: true,
      patientProfile: { select: { user: { select: { id: true, name: true } } } },
    },
  },
  participants: { include: { user: { select: { id: true, name: true } } } },
  messages: {
    orderBy: { createdAt: 'asc' as const },
    take: 100,
    include: {
      sender: { select: { id: true, name: true } },
      files: {
              where: { OR: [{ data: { not: null } }, { fileObject: { is: { status: 'READY' } } }] },
        select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
      },
    },
  },
};

/**
 * Creates (or reuses) a one-to-one clinical conversation between the patient
 * and a doctor who actually treats them at the selected organization. No
 * arbitrary participant IDs are accepted from the client.
 */
export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    await enforceRateLimit({ key: `conversation:create:${user.id}`, limit: 12, windowMs: 60_000 });
    const input = schema.parse(await readJson(request));

    const practice = await prisma.organizationPatient.findUnique({
      where: { id: input.organizationPatientId },
      select: {
        id: true,
        organizationId: true,
        patientProfileId: true,
        organization: { select: { name: true } },
        patientProfile: { select: { userId: true, user: { select: { id: true, name: true } } } },
      },
    });
    if (!practice) return fail(404, 'PATIENT_FILE_NOT_FOUND', 'ملف المريض غير موجود');

    if (input.mode === 'internal') {
      if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'المحادثة الداخلية متاحة للطبيب فقط');
      await requireDoctorPatientPractice(user, practice.id);
      if (!input.participantUserId) return fail(422, 'PARTICIPANT_REQUIRED', 'اختر طبيبًا أو موظفًا لمناقشة الحالة');
      if (input.participantUserId === user.id) return fail(422, 'SELF_CONVERSATION', 'لا يمكن بدء محادثة داخلية مع نفسك');

      const colleague = await prisma.membership.findFirst({
        where: {
          userId: input.participantUserId,
          organizationId: practice.organizationId,
          status: 'ACTIVE',
          user: { status: 'ACTIVE' },
        },
        select: {
          id: true,
          user: { select: { id: true, name: true, doctorProfile: { select: { id: true } } } },
        },
      });
      if (!colleague) return fail(404, 'COLLEAGUE_NOT_FOUND', 'الزميل غير موجود أو غير نشط في هذه المؤسسة');

      const existingInternal = await prisma.conversation.findFirst({
        where: {
          organizationPatientId: practice.id,
          isInternal: true,
          participants: { some: { userId: user.id } },
          AND: [
            { participants: { some: { userId: input.participantUserId } } },
            { participants: { none: { role: 'PATIENT' } } },
          ],
        },
        orderBy: { updatedAt: 'desc' },
        include: conversationInclude,
      });

      if (existingInternal) {
        if (input.body) {
          await prisma.message.create({
            data: { conversationId: existingInternal.id, senderId: user.id, body: input.body },
          });
          await prisma.conversation.update({ where: { id: existingInternal.id }, data: { updatedAt: new Date() } });
        }
        return ok({ conversation: existingInternal, created: false });
      }

      const conversation = await prisma.conversation.create({
        data: {
          organizationId: practice.organizationId,
          organizationPatientId: practice.id,
          subject: input.subject || 'مناقشة حالة',
          channelType: 'INTERNAL',
          isInternal: true,
          participants: {
            create: [
              { userId: user.id, role: 'DOCTOR' },
              { userId: input.participantUserId, role: colleague.user.doctorProfile ? 'DOCTOR' : 'STAFF' },
            ],
          },
          ...(input.body
            ? { messages: { create: { senderId: user.id, body: input.body } } }
            : {}),
        },
        include: conversationInclude,
      });

      await writeAudit({
        organizationId: practice.organizationId,
        actorUserId: user.id,
        action: 'conversation.internal_created',
        entity: 'Conversation',
        entityId: conversation.id,
        metadata: {
          organizationPatientId: practice.id,
          participantUserId: input.participantUserId,
          hasOpeningMessage: Boolean(input.body),
        },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok({ conversation, created: true }, { status: 201 });
    }

    let doctorProfileId = input.doctorProfileId;
    if (user.doctorProfileId) {
      const relationship = await prisma.appointment.findFirst({
        where: {
          doctorProfileId: user.doctorProfileId,
          organizationPatientId: practice.id,
          organizationId: practice.organizationId,
        },
        select: { id: true },
      });
      if (!relationship) return fail(403, 'NO_CLINICAL_RELATIONSHIP', 'لا توجد علاقة علاجية مع هذا المريض في المؤسسة');
      doctorProfileId = user.doctorProfileId;
    } else if (user.patientProfileId) {
      if (practice.patientProfileId !== user.patientProfileId) {
        return fail(403, 'NOT_YOUR_FILE', 'لا تملك صلاحية بدء محادثة لهذا الملف');
      }
      if (!doctorProfileId) {
        const latest = await prisma.appointment.findFirst({
          where: { organizationPatientId: practice.id },
          orderBy: { startAt: 'desc' },
          select: { doctorProfileId: true },
        });
        doctorProfileId = latest?.doctorProfileId;
      }
      if (!doctorProfileId) return fail(422, 'DOCTOR_REQUIRED', 'اختر الطبيب الذي تريد مراسلته');
      const relationship = await prisma.appointment.findFirst({
        where: { doctorProfileId, organizationPatientId: practice.id },
        select: { id: true },
      });
      if (!relationship) return fail(403, 'NO_CLINICAL_RELATIONSHIP', 'لا توجد علاقة علاجية مسجلة مع هذا الطبيب');
    } else {
      return fail(403, 'NOT_ALLOWED', 'هذا الإجراء متاح للمريض أو الطبيب فقط');
    }

    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: {
        id: true,
        userId: true,
        user: { select: { id: true, name: true } },
        organizations: {
          where: { organizationId: practice.organizationId, status: 'ACTIVE' },
          select: { id: true },
        },
      },
    });
    if (!doctor || !doctor.organizations.length) {
      return fail(404, 'DOCTOR_NOT_AVAILABLE', 'الطبيب غير متاح في هذه المؤسسة');
    }

    const patientUserId = practice.patientProfile.userId;
    const existing = await prisma.conversation.findFirst({
      where: {
        organizationPatientId: practice.id,
        participants: { some: { userId: patientUserId } },
        AND: { participants: { some: { userId: doctor.userId } } },
      },
      orderBy: { updatedAt: 'desc' },
      include: conversationInclude,
    });

    if (existing) {
      if (input.body) {
        await prisma.message.create({
          data: { conversationId: existing.id, senderId: user.id, body: input.body },
        });
        await prisma.conversation.update({ where: { id: existing.id }, data: { updatedAt: new Date() } });
      }
      return ok({ conversation: existing, created: false });
    }

    const conversation = await prisma.conversation.create({
      data: {
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        subject: input.subject || null,
        participants: {
          create: [
            { userId: patientUserId, role: 'PATIENT' },
            { userId: doctor.userId, role: 'DOCTOR' },
          ],
        },
        ...(input.body
          ? { messages: { create: { senderId: user.id, body: input.body } } }
          : {}),
      },
      include: conversationInclude,
    });

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: 'conversation.created',
      entity: 'Conversation',
      entityId: conversation.id,
      metadata: {
        organizationPatientId: practice.id,
        doctorProfileId: doctor.id,
        initiatedBy: user.doctorProfileId ? 'doctor' : 'patient',
        hasOpeningMessage: Boolean(input.body),
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ conversation, created: true }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
