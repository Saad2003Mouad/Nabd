import { prisma } from '@nabd/db';
import { HttpError, type AuthenticatedUser } from '@nabd/auth';
import { getPatientChart } from '@nabd/core';

/**
 * Writes into a patient chart require a verified doctor, an active practice in
 * the organization, and a real appointment relationship with that patient.
 * This mirrors the read guard used by the chart page.
 */
export async function requireDoctorPatientPractice(
  user: AuthenticatedUser,
  organizationPatientId: string,
) {
  if (!user.doctorProfileId) {
    throw new HttpError(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
  }

  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: user.doctorProfileId },
    select: { verificationStatus: true },
  });
  if (doctor?.verificationStatus !== 'VERIFIED') {
    throw new HttpError(403, 'DOCTOR_NOT_VERIFIED', 'تعديل الملف السريري متاح بعد توثيق حساب الطبيب');
  }

  const practice = await prisma.organizationPatient.findFirst({
    where: {
      id: organizationPatientId,
      organization: {
        doctorOrganizations: {
          some: { doctorProfileId: user.doctorProfileId, status: 'ACTIVE' },
        },
      },
    },
    select: {
      id: true,
      organizationId: true,
      patientProfileId: true,
      fileNumber: true,
      organization: { select: { id: true, name: true, timezone: true } },
      patientProfile: {
        select: {
          userId: true,
          dateOfBirth: true,
          gender: true,
          bloodType: true,
          user: { select: { id: true, name: true } },
        },
      },
    },
  });
  if (!practice) {
    throw new HttpError(404, 'PATIENT_NOT_FOUND', 'ملف المريض غير موجود في مؤسساتك');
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

  return practice;
}

/**
 * Resumes the doctor's open draft encounter for this patient, or creates one.
 * A draft is the documentation container for a visit: prescriptions and orders
 * can be attached before the doctor signs. Signing stays an explicit doctor
 * action and is never automatic.
 */
export async function ensureDraftEncounter(
  user: AuthenticatedUser,
  practice: Awaited<ReturnType<typeof requireDoctorPatientPractice>>,
  options: { appointmentId?: string | null } = {},
) {
  if (!user.doctorProfileId) {
    throw new HttpError(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
  }

  const existing = await prisma.clinicalEncounter.findFirst({
    where: {
      organizationId: practice.organizationId,
      organizationPatientId: practice.id,
      doctorProfileId: user.doctorProfileId,
      status: 'DRAFT',
    },
    orderBy: { updatedAt: 'desc' },
  });
  if (existing) return { encounter: existing, created: false };

  let appointmentId: string | null = null;
  if (options.appointmentId) {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: options.appointmentId,
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        doctorProfileId: user.doctorProfileId,
      },
      select: { id: true, encounter: { select: { id: true } } },
    });
    if (!appointment) {
      throw new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'الموعد غير موجود ضمن هذا الملف');
    }
    if (!appointment.encounter) appointmentId = appointment.id;
  }

  const encounter = await prisma.clinicalEncounter.create({
    data: {
      organizationId: practice.organizationId,
      organizationPatientId: practice.id,
      doctorProfileId: user.doctorProfileId,
      appointmentId,
      status: 'DRAFT',
    },
  });

  return { encounter, created: true };
}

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
