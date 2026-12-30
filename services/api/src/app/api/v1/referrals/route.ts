import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { withIdempotency } from '@/lib/idempotency';

const createSchema = z.object({
  sourceEncounterId: z.string().min(1),
  destinationOrganizationId: z.string().min(1),
  destinationDoctorProfileId: z.string().min(1).optional(),
  specialty: z.string().trim().min(2).max(100),
  reason: z.string().trim().min(3).max(1000),
  clinicalQuestion: z.string().trim().max(2000).optional(),
  priority: z.enum(['ROUTINE', 'URGENT']).default('ROUTINE'),
});

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'إنشاء الإحالات متاح للطبيب فقط');
    const input = createSchema.parse(await readJson(request));

    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: user.doctorProfileId },
      select: { verificationStatus: true },
    });
    if (doctor?.verificationStatus !== 'VERIFIED') return fail(403, 'DOCTOR_NOT_VERIFIED', 'يجب توثيق حساب الطبيب قبل إرسال الإحالات');

    const encounter = await prisma.clinicalEncounter.findFirst({
      where: {
        id: input.sourceEncounterId,
        doctorProfileId: user.doctorProfileId,
        status: 'SIGNED',
        organization: { doctorOrganizations: { some: { doctorProfileId: user.doctorProfileId, status: 'ACTIVE' } } },
      },
      select: {
        id: true, organizationId: true, signedAt: true, chiefComplaint: true, assessment: true, plan: true,
        diagnoses: { select: { description: true }, orderBy: { createdAt: 'asc' } },
        organizationPatient: { select: { patientProfileId: true } },
      },
    });
    if (!encounter) return fail(404, 'SIGNED_ENCOUNTER_NOT_FOUND', 'الزيارة الموقعة غير متاحة لهذا الطبيب');
    if (encounter.organizationId === input.destinationOrganizationId) return fail(422, 'SAME_ORGANIZATION', 'اختر مؤسسة إحالة مختلفة عن المؤسسة الحالية');

    const destination = await prisma.organization.findFirst({
      where: { id: input.destinationOrganizationId, status: 'APPROVED' },
      select: { id: true },
    });
    if (!destination) return fail(404, 'DESTINATION_NOT_FOUND', 'المؤسسة المستقبلة غير متاحة');

    if (input.destinationDoctorProfileId) {
      const doctorAtDestination = await prisma.doctorOrganization.findFirst({
        where: {
          doctorProfileId: input.destinationDoctorProfileId,
          organizationId: input.destinationOrganizationId,
          status: 'ACTIVE',
          doctorProfile: { verificationStatus: 'VERIFIED' },
        },
        select: { id: true },
      });
      if (!doctorAtDestination) return fail(422, 'INVALID_DESTINATION_DOCTOR', 'الطبيب المحدد غير موثق أو لا يعمل في المؤسسة المستقبلة');
    }

    const { data: referral, replayed } = await withIdempotency(
      request,
      {
        userId: user.id,
        organizationId: encounter.organizationId,
        endpoint: 'POST:/api/v1/referrals',
        payload: input,
      },
      async () => {
        const createdRef = await prisma.$transaction(async (tx) => {
          const created = await tx.medicalReferral.create({
            data: {
              patientProfileId: encounter.organizationPatient.patientProfileId,
              sourceOrganizationId: encounter.organizationId,
              sourceDoctorProfileId: user.doctorProfileId!,
              sourceEncounterId: encounter.id,
              encounterSnapshot: {
                signedAt: encounter.signedAt?.toISOString() ?? null,
                chiefComplaint: encounter.chiefComplaint,
                assessment: encounter.assessment,
                plan: encounter.plan,
                diagnoses: encounter.diagnoses.map(({ description }) => description),
              },
              destinationOrganizationId: destination.id,
              destinationDoctorProfileId: input.destinationDoctorProfileId,
              specialty: input.specialty,
              reason: input.reason,
              clinicalQuestion: input.clinicalQuestion || null,
              priority: input.priority,
              status: 'AWAITING_PATIENT',
              events: { create: { actorId: user.id, action: 'created', metadata: { priority: input.priority } } },
            },
            select: { id: true, patientProfileId: true, sourceOrganizationId: true, status: true },
          });
          const patient = await tx.patientProfile.findUniqueOrThrow({
            where: { id: created.patientProfileId },
            select: { userId: true, user: { select: { locale: true } } },
          });
          await tx.notification.create({
            data: {
              userId: patient.userId,
              organizationId: created.sourceOrganizationId,
              type: 'REFERRAL_CONSENT',
              title: patient.user.locale === 'en' ? 'Referral approval required' : 'موافقة إحالة طبية مطلوبة',
              body: patient.user.locale === 'en' ? 'Review this referral before any information is shared with another care provider.' : 'يرجى مراجعة طلب إحالة طبي قبل مشاركة أي معلومات مع جهة أخرى.',
              data: { href: '/patient/referrals', referralId: created.id },
            },
          });
          return created;
        });

        await writeAudit({
          organizationId: createdRef.sourceOrganizationId,
          actorUserId: user.id,
          action: 'medical_referral.created',
          entity: 'MedicalReferral',
          entityId: createdRef.id,
          metadata: { destinationOrganizationId: destination.id, status: createdRef.status },
          ip: clientIp(request),
          userAgent: request.headers.get('user-agent'),
        });

        return createdRef;
      },
    );

    return ok(referral, {
      status: replayed ? 200 : 201,
      ...(replayed ? { headers: { 'x-idempotent-replay': 'true' } } : {}),
    });
  } catch (error) {
    return handleError(error);
  }
}
