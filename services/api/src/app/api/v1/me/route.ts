import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, handleError, ok, readJson } from '@/lib/http';

const profileSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(7).max(24).optional(),
  locale: z.enum(['ar', 'en']).optional(),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(240).optional(),
  emergencyName: z.string().trim().max(120).optional(),
  emergencyPhone: z.string().trim().max(24).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireSession(request);
    const input = profileSchema.parse(await readJson(request));

    if (input.name !== undefined || input.phone !== undefined || input.locale !== undefined) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.locale !== undefined ? { locale: input.locale } : {}),
        },
      });
    }

    if (user.patientProfileId && (input.city !== undefined || input.address !== undefined || input.emergencyName !== undefined || input.emergencyPhone !== undefined)) {
      await prisma.patientProfile.update({
        where: { id: user.patientProfileId },
        data: {
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.emergencyName !== undefined ? { emergencyName: input.emergencyName } : {}),
          ...(input.emergencyPhone !== undefined ? { emergencyPhone: input.emergencyPhone } : {}),
        },
      });
    }

    await writeAudit({
      actorUserId: user.id,
      action: 'profile.updated',
      entity: 'User',
      entityId: user.id,
      metadata: { fields: Object.keys(input) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ updated: true });
  } catch (error) {
    return handleError(error);
  }
}
