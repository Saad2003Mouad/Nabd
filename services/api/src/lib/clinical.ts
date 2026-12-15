import { prisma } from '@nabd/db';
import { HttpError, type AuthenticatedUser } from '@nabd/auth';
import { getPatientChart } from '@nabd/core';

/**
 * Clinical intelligence is only available to a verified doctor who has an
 * active practice relationship and at least one appointment with the patient
 * inside the selected organization. The chart read still passes through the
 * consent-aware getPatientChart helper.
 */
export async function requireDoctorPatientAccess(
  user: AuthenticatedUser,
  patientProfileId: string,
  organizationId: string,
) {
  if (!user.doctorProfileId) {
    throw new HttpError(403, 'NOT_A_DOCTOR', 'هذا الإجراء متاح للطبيب فقط');
  }

  const practice = await prisma.organizationPatient.findFirst({
    where: {
      patientProfileId,
      organizationId,
      organization: {
        doctorOrganizations: {
          some: { doctorProfileId: user.doctorProfileId, status: 'ACTIVE' },
        },
      },
    },
    select: {
      id: true,
      organizationId: true,
      fileNumber: true,
      organization: { select: { name: true, timezone: true } },
      patientProfile: {
        select: {
          id: true,
          dateOfBirth: true,
          gender: true,
          bloodType: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!practice) {
    throw new HttpError(404, 'PATIENT_NOT_FOUND', 'ملف المريض غير متاح في هذه المؤسسة');
  }

  const relationship = await prisma.appointment.findFirst({
    where: {
      doctorProfileId: user.doctorProfileId,
      organizationPatientId: practice.id,
    },
    select: { id: true },
  });
  if (!relationship) {
    throw new HttpError(403, 'NO_CLINICAL_RELATIONSHIP', 'لا توجد علاقة علاجية مسجلة مع هذا المريض في المؤسسة');
  }

  const chart = await getPatientChart(patientProfileId, organizationId, user.id);
  return { practice, chart };
}
