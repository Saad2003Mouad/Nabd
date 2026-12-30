import { prisma } from '@nabd/db';
import { organizationApplySchema } from '@nabd/contracts';
import { z } from 'zod';
import { emailSchema, phoneSchema } from '@nabd/contracts';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, handleError, ok, readJson } from '@/lib/http';

const schema = organizationApplySchema.extend({
  ownerName: z.string().trim().min(2).max(160).optional(),
  ownerEmail: emailSchema.optional(),
  ownerPhone: phoneSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `apply:org:${ip ?? 'unknown'}`, limit: 5, windowMs: 60 * 60_000 });
    const input = schema.parse(await readJson(request));

    const reference = `NBD-ORG-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const application = await prisma.organizationApplication.create({
      data: {
        reference,
        organizationName: input.name,
        legalName: input.legalName,
        type: input.type,
        licenseNumber: input.licenseNumber,
        countryCode: input.countryCode,
        city: input.city,
        email: input.email,
        phone: input.phone,
        website: input.website || null,
        description: input.description || null,
        ownerName: input.ownerName || input.legalName,
        ownerEmail: input.ownerEmail || input.email,
        ownerPhone: input.ownerPhone || input.phone,
        status: 'SUBMITTED',
      },
      select: { id: true, reference: true, status: true, submittedAt: true },
    });

    await writeAudit({
      action: 'organization.application.submitted',
      entity: 'OrganizationApplication',
      entityId: application.id,
      metadata: { reference, type: input.type, countryCode: input.countryCode },
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    return ok(application, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
