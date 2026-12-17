import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  bio: z.string().trim().max(3000).optional(),
  yearsOfExperience: z.number().int().min(0).max(70).optional(),
  specialties: z.array(z.string().trim().min(2).max(80)).min(1).max(8).optional(),
  languages: z.array(z.string().trim().min(2).max(10)).min(1).max(6).optional(),
  licenseNumber: z.string().trim().min(2).max(120).optional(),
  travelBufferMinutes: z.number().int().min(0).max(180).optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const input = schema.parse(await readJson(request));

    const profile = await prisma.doctorProfile.update({
      where: { id: user.doctorProfileId },
      data: {
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.yearsOfExperience !== undefined ? { yearsOfExperience: input.yearsOfExperience } : {}),
        ...(input.specialties ? { specialties: input.specialties } : {}),
        ...(input.languages ? { languages: input.languages } : {}),
        ...(input.licenseNumber ? { licenseNumber: input.licenseNumber } : {}),
        ...(input.travelBufferMinutes !== undefined
          ? { travelBufferMinutes: input.travelBufferMinutes }
          : {}),
      },
      select: {
        id: true,
        bio: true,
        yearsOfExperience: true,
        specialties: true,
        languages: true,
        licenseNumber: true,
        travelBufferMinutes: true,
      },
    });

    await writeAudit({
      actorUserId: user.id,
      action: 'doctor.profile_updated',
      entity: 'DoctorProfile',
      entityId: profile.id,
      metadata: { fields: Object.keys(input) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(profile);
  } catch (error) {
    return handleError(error);
  }
}
