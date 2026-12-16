import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { fail, handleError, ok } from '@/lib/http';

/**
 * Profile payload for the mobile app. The session user is safe to return;
 * patient-specific contact and emergency fields are read separately because
 * they live on PatientProfile, not User. Editing still goes through PATCH
 * /api/v1/me, which validates every field and writes an audit entry.
 */
export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');

    const patient = await prisma.patientProfile.findUnique({
      where: { id: user.patientProfileId },
      select: {
        city: true,
        address: true,
        bloodType: true,
        emergencyName: true,
        emergencyPhone: true,
      },
    });

    return ok({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        locale: user.locale,
        timezone: user.timezone,
      },
      patient,
    });
  } catch (error) {
    return handleError(error);
  }
}
