import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { requireDoctorPatientPractice } from '@/lib/clinical';

const severity = z.enum(['mild', 'moderate', 'severe', 'life-threatening']).optional();

const createSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('allergy'),
    substance: z.string().trim().min(2).max(160),
    reaction: z.string().trim().max(300).optional(),
    severity,
  }),
  z.object({
    kind: z.literal('condition'),
    name: z.string().trim().min(2).max(200),
    code: z.string().trim().max(30).optional(),
    status: z.enum(['ACTIVE', 'RESOLVED']).default('ACTIVE'),
    onsetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  z.object({
    kind: z.literal('medication'),
    name: z.string().trim().min(2).max(200),
    dose: z.string().trim().max(80).optional(),
    frequency: z.string().trim().max(120).optional(),
    route: z.enum(['oral', 'iv', 'im', 'sc', 'topical', 'inhaled', 'rectal', 'other']).optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    isActive: z.boolean().default(true),
  }),
]);

const updateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('allergy'),
    recordId: z.string().min(1),
    substance: z.string().trim().min(2).max(160),
    reaction: z.string().trim().max(300).optional(),
    severity,
  }),
  z.object({
    kind: z.literal('condition'),
    recordId: z.string().min(1),
    name: z.string().trim().min(2).max(200),
    code: z.string().trim().max(30).optional(),
    status: z.enum(['ACTIVE', 'RESOLVED']),
    onsetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  z.object({
    kind: z.literal('medication'),
    recordId: z.string().min(1),
    name: z.string().trim().min(2).max(200),
    dose: z.string().trim().max(80).optional(),
    frequency: z.string().trim().max(120).optional(),
    route: z.enum(['oral', 'iv', 'im', 'sc', 'topical', 'inhaled', 'rectal', 'other']).optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    isActive: z.boolean(),
  }),
]);

const deleteSchema = z.object({
  kind: z.enum(['allergy', 'condition', 'medication']),
  recordId: z.string().min(1),
});

function auditAction(kind: string, action: 'created' | 'updated' | 'deleted') {
  return `patient.${kind}_${action}`;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = createSchema.parse(await readJson(request));

    let recordId = '';
    if (input.kind === 'allergy') {
      const record = await prisma.allergy.create({
        data: {
          organizationPatientId: practice.id,
          substance: input.substance,
          reaction: input.reaction || null,
          severity: input.severity || null,
          recordedById: user.id,
        },
        select: { id: true },
      });
      recordId = record.id;
    } else if (input.kind === 'condition') {
      const record = await prisma.condition.create({
        data: {
          organizationPatientId: practice.id,
          name: input.name,
          code: input.code || null,
          status: input.status,
          onsetDate: input.onsetDate ? new Date(`${input.onsetDate}T00:00:00.000Z`) : null,
          recordedById: user.id,
        },
        select: { id: true },
      });
      recordId = record.id;
    } else {
      const record = await prisma.medication.create({
        data: {
          organizationPatientId: practice.id,
          name: input.name,
          dose: input.dose || null,
          frequency: input.frequency || null,
          route: input.route || null,
          startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : new Date(),
          isActive: input.isActive,
          prescribedById: user.doctorProfileId,
        },
        select: { id: true },
      });
      recordId = record.id;
    }

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: auditAction(input.kind, 'created'),
      entity: input.kind === 'allergy' ? 'Allergy' : input.kind === 'condition' ? 'Condition' : 'Medication',
      entityId: recordId,
      metadata: { organizationPatientId: practice.id, fileNumber: practice.fileNumber },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: recordId }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = updateSchema.parse(await readJson(request));

    if (input.kind === 'allergy') {
      const existing = await prisma.allergy.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الحساسية غير موجود');
      await prisma.allergy.update({
        where: { id: existing.id },
        data: { substance: input.substance, reaction: input.reaction || null, severity: input.severity || null },
      });
    } else if (input.kind === 'condition') {
      const existing = await prisma.condition.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الحالة غير موجود');
      await prisma.condition.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          code: input.code || null,
          status: input.status,
          onsetDate: input.onsetDate ? new Date(`${input.onsetDate}T00:00:00.000Z`) : null,
        },
      });
    } else {
      const existing = await prisma.medication.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الدواء غير موجود');
      await prisma.medication.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          dose: input.dose || null,
          frequency: input.frequency || null,
          route: input.route || null,
          startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : undefined,
          isActive: input.isActive,
        },
      });
    }

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: auditAction(input.kind, 'updated'),
      entity: input.kind === 'allergy' ? 'Allergy' : input.kind === 'condition' ? 'Condition' : 'Medication',
      entityId: input.recordId,
      metadata: { organizationPatientId: practice.id, fileNumber: practice.fileNumber },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: input.recordId });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = deleteSchema.parse(await readJson(request));

    if (input.kind === 'allergy') {
      const existing = await prisma.allergy.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الحساسية غير موجود');
      await prisma.allergy.delete({ where: { id: existing.id } });
    } else if (input.kind === 'condition') {
      const existing = await prisma.condition.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الحالة غير موجود');
      await prisma.condition.delete({ where: { id: existing.id } });
    } else {
      const existing = await prisma.medication.findFirst({ where: { id: input.recordId, organizationPatientId: practice.id }, select: { id: true } });
      if (!existing) return fail(404, 'NOT_FOUND', 'سجل الدواء غير موجود');
      await prisma.medication.delete({ where: { id: existing.id } });
    }

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: auditAction(input.kind, 'deleted'),
      entity: input.kind === 'allergy' ? 'Allergy' : input.kind === 'condition' ? 'Condition' : 'Medication',
      entityId: input.recordId,
      metadata: { organizationPatientId: practice.id, fileNumber: practice.fileNumber },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: input.recordId });
  } catch (error) {
    return handleError(error);
  }
}
