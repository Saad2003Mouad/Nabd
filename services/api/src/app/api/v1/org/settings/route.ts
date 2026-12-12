import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  legalName: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1500).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(160).optional(),
  website: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
});

export async function PATCH(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'settings:write');
    const input = schema.parse(await readJson(request));

    const updated = await prisma.organization.update({
      where: { id: tenant.organizationId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.legalName !== undefined ? { legalName: input.legalName || null } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.website !== undefined ? { website: input.website || null } : {}),
        ...(input.city !== undefined ? { city: input.city || null } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'organization.settings_updated',
      entity: 'Organization',
      entityId: updated.id,
      metadata: { fields: Object.keys(input) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
