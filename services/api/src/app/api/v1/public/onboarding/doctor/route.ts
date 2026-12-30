import { doctorOnboardSchema } from '@nabd/contracts';
import { SESSION_COOKIE, createSession, getSessionByToken, hashPassword, sessionCookieOptions } from '@nabd/auth';
import { onboardDoctorAccount, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, enforceRateLimit, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `onboard:doctor:${ip ?? 'unknown'}`, limit: 8, windowMs: 60 * 60_000, failPolicy: 'closed' });
    const input = doctorOnboardSchema.parse(await readJson(request));

    const passwordHash = await hashPassword(input.password);
    const result = await onboardDoctorAccount({
      passwordHash,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      locale: input.locale,
      licenseNumber: input.licenseNumber,
      licenseCountry: input.licenseCountry,
      licenseExpiry: input.licenseExpiry,
      specialties: input.specialties,
      yearsOfExperience: input.yearsOfExperience,
      bio: input.bio,
      languages: input.languages,
      city: input.city,
      documentsNote: input.documentsNote,
      ownClinic: input.ownClinic,
      clinic: input.clinic,
      affiliationRequests: input.affiliationRequests,
    });

    const session = await createSession(result.user.id, null, {
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    await writeAudit({
      actorUserId: result.user.id,
      organizationId: result.clinicOrganization?.id,
      action: 'doctor.onboarded',
      entity: 'DoctorProfile',
      entityId: result.doctorProfile.id,
      metadata: {
        ownClinic: Boolean(result.clinicOrganization),
        clinicOrganizationStatus: result.clinicOrganization?.status ?? null,
        affiliationRequests: result.affiliationRequests,
        profileStatus: result.doctorProfile.verificationStatus,
      },
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    const sessionUser = await getSessionByToken(session.token);
    const response = ok(
      {
        user: sessionUser,
        doctorProfile: result.doctorProfile,
        clinicOrganization: result.clinicOrganization,
        affiliationRequests: result.affiliationRequests,
        token: session.token,
        expiresAt: session.expiresAt,
      },
      { status: 201 },
    );
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions());
    return response;
  } catch (error) {
    const mapped = bookingErrorResponse(error);
    if (mapped) return mapped;
    return handleError(error);
  }
}
