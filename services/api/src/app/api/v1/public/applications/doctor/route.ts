import { prisma } from '@nabd/db';
import { doctorApplySchema, emailSchema, phoneSchema } from '@nabd/contracts';
import { z } from 'zod';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, handleError, ok, readJson } from '@/lib/http';

const schema = doctorApplySchema.extend({
  fullName: z.string().trim().min(2).max(160),
  email: emailSchema,
  phone: phoneSchema,
  city: z.string().trim().max(80).optional(),
  licenseExpiry: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `apply:doctor:${ip ?? 'unknown'}`, limit: 5, windowMs: 60 * 60_000 });
    const input = schema.parse(await readJson(request));

    const reference = `NBD-DOC-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const application = await prisma.doctorApplication.create({
      data: {
        reference,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        licenseNumber: input.licenseNumber,
        licenseCountry: input.licenseCountry,
        licenseExpiry: input.licenseExpiry ? new Date(input.licenseExpiry) : null,
        specialty: input.specialties[0] || 'General',
        subSpecialties: input.specialties.slice(1),
        yearsExperience: input.yearsOfExperience,
        bio: input.bio || null,
        languages: input.languages,
        city: input.city || null,
        status: 'SUBMITTED',
      },
      select: { id: true, reference: true, status: true, submittedAt: true },
    });

    await writeAudit({
      action: 'doctor.application.submitted',
      entity: 'DoctorApplication',
      entityId: application.id,
      metadata: { reference, licenseCountry: input.licenseCountry },
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    return ok(application, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
