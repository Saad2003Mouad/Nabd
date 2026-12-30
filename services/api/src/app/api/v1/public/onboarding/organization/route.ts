import { organizationOnboardSchema } from '@nabd/contracts';
import { SESSION_COOKIE, createSession, getSessionByToken, hashPassword, sessionCookieOptions } from '@nabd/auth';
import { onboardOrganizationAccount, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, enforceRateLimit, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `onboard:org:${ip ?? 'unknown'}`, limit: 8, windowMs: 60 * 60_000, failPolicy: 'closed' });
    const input = organizationOnboardSchema.parse(await readJson(request));

    const passwordHash = await hashPassword(input.password);
    const result = await onboardOrganizationAccount({
      passwordHash,
      name: input.name,
      legalName: input.legalName,
      type: input.type,
      countryCode: input.countryCode,
      city: input.city,
      address: input.address,
      email: input.email,
      phone: input.phone,
      website: input.website,
      description: input.description,
      licenseNumber: input.licenseNumber,
      ownerName: input.ownerName,
      locale: input.locale,
      documentsNote: input.documentsNote,
    });

    const session = await createSession(result.user.id, null, {
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    await writeAudit({
      actorUserId: result.user.id,
      organizationId: result.organization.id,
      action: 'organization.onboarded',
      entity: 'Organization',
      entityId: result.organization.id,
      metadata: { slug: result.organization.slug, type: result.organization.type },
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    const sessionUser = await getSessionByToken(session.token);
    const response = ok(
      {
        user: sessionUser,
        organization: result.organization,
        branch: result.branch,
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
