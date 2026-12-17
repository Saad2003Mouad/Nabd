import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { promoteEligibleAffiliations, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (!['SUPER_ADMIN', 'COMPLIANCE'].includes(admin.platformRole ?? '')) {
      return fail(403, 'PERMISSION_DENIED', 'مراجعة اعتماد الأطباء تتطلب صلاحية الامتثال');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const doctor = await prisma.doctorProfile.findUnique({
      where: { id },
      select: { id: true, verificationStatus: true, userId: true, user: { select: { name: true } } },
    });
    if (!doctor) return fail(404, 'NOT_FOUND', 'ملف الطبيب غير موجود');
    if (input.action === 'REJECT' && !input.note) {
      return fail(422, 'NOTE_REQUIRED', 'سبب الرفض مطلوب');
    }

    const status = input.action === 'APPROVE' ? 'VERIFIED' : 'REJECTED';

    await prisma.$transaction(async (tx) => {
      await tx.doctorProfile.update({
        where: { id: doctor.id },
        data: { verificationStatus: status },
      });
      await tx.verificationDocument.updateMany({
        where: { doctorProfileId: doctor.id, status: 'PENDING' },
        data: {
          status: input.action === 'APPROVE' ? 'VERIFIED' : 'REJECTED',
          reviewedById: admin.id,
          reviewedAt: new Date(),
          notes: input.note,
        },
      });
      if (input.action === 'APPROVE') {
        await promoteEligibleAffiliations(tx, { doctorProfileId: doctor.id });
      }
    });

    await prisma.notification.create({
      data: {
        userId: doctor.userId,
        type: 'DOCTOR_VERIFICATION',
        title: input.action === 'APPROVE' ? 'تم اعتماد ملفك المهني' : 'تم رفض طلب الاعتماد',
        body: input.note || doctor.user.name,
        data: { href: '/doctor/profile' },
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: `doctor.${input.action.toLowerCase()}`,
      entity: 'DoctorProfile',
      entityId: doctor.id,
      metadata: { from: doctor.verificationStatus, to: status, note: input.note ?? null },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: doctor.id, status });
  } catch (error) {
    return handleError(error);
  }
}
