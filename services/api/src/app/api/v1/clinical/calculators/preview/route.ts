import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import {
  ClinicalCalculationError,
  calculatorRegistryVersionUsable,
  computeCalculator,
} from '@nabd/core';
import { z } from 'zod';
import { enforceRateLimit, fail, handleError, ok, readJson, clientIp } from '@/lib/http';

const bodySchema = z.object({
  calculatorId: z.string().trim().min(1).max(80),
  inputs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

/**
 * Educational calculator preview. It never writes a clinical calculation,
 * never contacts patient records, and reports the real registry review status.
 * Saving a result requires an approved, published, in-date calculator version
 * through POST /api/v1/clinical/patients/[id]/calculations.
 */
export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    await enforceRateLimit({
      key: `clinical-calculator-preview:${user.id}:${clientIp(request) ?? 'unknown'}`,
      limit: 60,
      windowMs: 60_000,
    });
    const input = bodySchema.parse(await readJson(request));

    const result = computeCalculator(input.calculatorId, input.inputs);
    const registryVersion = await prisma.clinicalCalculatorVersion.findFirst({
      where: { calculator: { code: result.calculatorId }, version: result.version },
      select: {
        id: true,
        version: true,
        reviewStatus: true,
        reviewedAt: true,
        publishedAt: true,
        effectiveAt: true,
        expiresAt: true,
      },
    });
    const clinicallyUsable = calculatorRegistryVersionUsable(registryVersion);

    return ok({
      result,
      status: {
        calculatorId: result.calculatorId,
        version: result.version,
        registered: Boolean(registryVersion),
        reviewStatus: registryVersion?.reviewStatus ?? null,
        reviewedAt: registryVersion?.reviewedAt?.toISOString() ?? null,
        publishedAt: registryVersion?.publishedAt?.toISOString() ?? null,
        clinicallyUsable,
        saved: false,
      },
    });
  } catch (error) {
    if (error instanceof ClinicalCalculationError) {
      return fail(
        422,
        'CALCULATION_INVALID',
        error.clinicalMessage.ar,
        error.field ? [{ path: error.field, message: error.clinicalMessage.ar }] : undefined,
      );
    }
    return handleError(error);
  }
}
