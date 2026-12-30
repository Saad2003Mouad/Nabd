import { prisma, Prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import {
  ClinicalCalculationError,
  calculatorRegistryVersionUsable,
  computeCalculator,
  writeAudit,
} from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { requireDoctorPatientAccess } from '@/lib/clinical';

const bodySchema = z.object({
  organizationId: z.string().min(1),
  calculatorId: z.string().min(1).max(80),
  inputs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  encounterId: z.string().min(1).optional(),
});

function jsonValue<T>(value: T): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const input = bodySchema.parse(await readJson(request));
    const { practice } = await requireDoctorPatientAccess(user, id, input.organizationId);

    if (input.encounterId) {
      const encounter = await prisma.clinicalEncounter.findFirst({
        where: {
          id: input.encounterId,
          organizationId: input.organizationId,
          organizationPatientId: practice.id,
          doctorProfileId: user.doctorProfileId!,
        },
        select: { id: true },
      });
      if (!encounter) return fail(404, 'ENCOUNTER_NOT_FOUND', 'الزيارة غير متاحة لهذا المريض أو هذا الطبيب');
    }

    const result = computeCalculator(input.calculatorId, input.inputs);
    // Clinical use requires the exact registry version to be APPROVED by a
    // qualified reviewer, published, and in date. Unapproved or missing
    // registry versions fail closed and are never linked as knowledge.
    const registryVersion = await prisma.clinicalCalculatorVersion.findFirst({
      where: { calculator: { code: result.calculatorId }, version: result.version },
      select: {
        id: true,
        reviewStatus: true,
        reviewedAt: true,
        publishedAt: true,
        effectiveAt: true,
        expiresAt: true,
      },
    });
    if (!registryVersion || !calculatorRegistryVersionUsable(registryVersion)) {
      return fail(
        422,
        'CALCULATOR_NOT_APPROVED',
        'هذه الحاسبة غير معتمدة ومنشورة سريريًا بعد، ولا يمكن حفظ نتيجة منها في ملف المريض.',
        {
          calculatorId: result.calculatorId,
          calculatorVersion: result.version,
          reviewStatus: registryVersion?.reviewStatus ?? null,
          published: Boolean(registryVersion?.publishedAt),
        },
      );
    }
    const saved = await prisma.clinicalCalculation.create({
      data: {
        patientProfileId: id,
        organizationId: input.organizationId,
        organizationPatientId: practice.id,
        doctorProfileId: user.doctorProfileId!,
        encounterId: input.encounterId,
        calculatorId: result.calculatorId,
        calculatorVersion: result.version,
        knowledgeVersionId: registryVersion.id,
        title: result.title.ar,
        category: result.category,
        inputs: jsonValue(result.inputs),
        output: jsonValue(result.output),
        interpretation: result.output.interpretation.ar,
      },
      select: {
        id: true,
        calculatorId: true,
        calculatorVersion: true,
        knowledgeVersionId: true,
        title: true,
        category: true,
        inputs: true,
        output: true,
        interpretation: true,
        encounterId: true,
        createdAt: true,
        doctorProfile: { select: { user: { select: { name: true } } } },
      },
    });

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'clinical.calculation.created',
      entity: 'ClinicalCalculation',
      entityId: saved.id,
      metadata: {
        calculatorId: result.calculatorId,
        calculatorVersion: result.version,
        knowledgeVersionId: registryVersion.id,
        knowledgeReviewStatus: registryVersion.reviewStatus,
        category: result.category,
        severity: result.output.severity,
        encounterId: input.encounterId ?? null,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ calculation: saved, result }, { status: 201 });
  } catch (error) {
    if (error instanceof ClinicalCalculationError) {
      return fail(422, 'CALCULATION_INVALID', error.message, error.field ? [{ path: error.field, message: error.clinicalMessage.ar }] : undefined);
    }
    return handleError(error);
  }
}
