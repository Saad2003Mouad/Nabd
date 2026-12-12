import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  organizationPatientId: z.string().min(1),
  items: z.array(z.object({
    description: z.string().trim().min(2).max(200),
    quantity: z.number().positive().max(100).default(1),
    unitPrice: z.number().min(0).max(10_000_000),
  })).min(1).max(20),
  tax: z.number().min(0).max(10_000_000).default(0),
  dueAt: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'finance:write');
    const input = schema.parse(await readJson(request));

    const patient = await prisma.organizationPatient.findFirst({
      where: { id: input.organizationPatientId, organizationId: tenant.organizationId },
      select: { id: true },
    });
    if (!patient) return fail(422, 'PATIENT_NOT_IN_ORGANIZATION', 'ملف المريض غير مرتبط بهذه المؤسسة');

    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
      select: { currency: true },
    });

    const subtotal = input.items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
    const total = subtotal + input.tax;
    const number = `NBD-INV-${Date.now().toString(36).toUpperCase()}`;

    const invoice = await prisma.invoice.create({
      data: {
        organizationId: tenant.organizationId,
        organizationPatientId: patient.id,
        number,
        status: 'ISSUED',
        currency: organization.currency,
        subtotal,
        tax: input.tax,
        total,
        issuedAt: new Date(),
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        createdById: tenant.user.id,
        items: {
          create: input.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          })),
        },
      },
      include: {
        items: true,
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'invoice.created',
      entity: 'Invoice',
      entityId: invoice.id,
      metadata: { number: invoice.number, total, provider: 'manual' },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(invoice, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
