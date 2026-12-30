import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import {
  KnowledgeReviewError,
  SUPPORTED_REVIEW_ENTITY_TYPES,
  getKnowledgeProvenance,
  isKnowledgeEntityType,
  reviewKnowledgeEntity,
  verifyEntityReviewChain,
  writeAudit,
} from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

/**
 * Platform-only clinical knowledge review endpoint.
 *
 * Administrative triage (submitting, rejecting, expiring) is available to
 * SUPER_ADMIN / COMPLIANCE platform users. Approval decisions are additionally
 * gated inside reviewKnowledgeEntity: the reviewer must hold an active,
 * verified, unexpired physician or pharmacist credential verified by another
 * user. Nothing here auto-approves; every decision is recorded in the
 * tamper-evident review history chain plus the platform audit log.
 */
const REVIEWER_ROLES = new Set(['SUPER_ADMIN', 'COMPLIANCE']);

const reviewSchema = z.object({
  entityType: z.string().min(1).max(80),
  entityId: z.string().min(1).max(120),
  decision: z.enum(['SUBMITTED', 'APPROVED', 'REJECTED', 'EXPIRED']),
  reason: z.string().trim().max(2000).optional(),
  comment: z.string().trim().max(2000).optional(),
});

const PENDING_MODELS: Record<string, { model: string; label: string }> = {
  ActiveIngredient: { model: 'activeIngredient', label: 'canonicalName' },
  DrugProduct: { model: 'drugProduct', label: 'canonicalName' },
  DrugBrand: { model: 'drugBrand', label: 'name' },
  DrugInteraction: { model: 'drugInteraction', label: 'id' },
  DrugSafetyRule: { model: 'drugSafetyRule', label: 'title' },
  AllergyCrossReactivity: { model: 'allergyCrossReactivity', label: 'relationship' },
  DoseGuideline: { model: 'doseGuideline', label: 'indicationText' },
  LaboratoryTest: { model: 'laboratoryTest', label: 'canonicalName' },
  LaboratoryReferenceRange: { model: 'laboratoryReferenceRange', label: 'notes' },
  ClinicalCalculatorVersion: { model: 'clinicalCalculatorVersion', label: 'version' },
  GuidelineRecommendation: { model: 'guidelineRecommendation', label: 'text' },
  ClinicalEvidenceRecord: { model: 'clinicalEvidenceRecord', label: 'title' },
};

function authorizeReviewer(user: Awaited<ReturnType<typeof requirePlatformAdmin>>) {
  if (!user.platformRole || !REVIEWER_ROLES.has(user.platformRole)) {
    return fail(403, 'PERMISSION_DENIED', 'مراجعة المعرفة السريرية تتطلب صلاحية مشرف منصة أو امتثال');
  }
  return null;
}

function reviewError(error: unknown) {
  if (!(error instanceof KnowledgeReviewError)) return null;
  const status = error.code === 'ENTITY_NOT_FOUND' || error.code === 'EVIDENCE_NOT_FOUND' ? 404 : 422;
  return fail(status, error.code, error.message, error.details);
}

export async function GET(request: Request) {
  try {
    const user = await requirePlatformAdmin(request);
    const denied = authorizeReviewer(user);
    if (denied) return denied;

    const url = new URL(request.url);
    const entityType = url.searchParams.get('entityType')?.trim();
    const entityId = url.searchParams.get('entityId')?.trim();
    const mode = url.searchParams.get('mode')?.trim() || 'provenance';

    if (entityType && entityId) {
      if (!isKnowledgeEntityType(entityType)) {
        return fail(422, 'UNSUPPORTED_ENTITY_TYPE', `Unsupported review entity type: ${entityType}`, {
          supported: SUPPORTED_REVIEW_ENTITY_TYPES,
        });
      }
      if (mode === 'chain') {
        const result = await verifyEntityReviewChain(prisma, entityType, entityId);
        return ok(result);
      }
      const provenance = await getKnowledgeProvenance(prisma, entityType, entityId);
      return ok(provenance);
    }

    // Pending-review queue across all reviewable knowledge types. One failing
    // entity type must not hide the rest of the queue; per-type failures are
    // reported explicitly instead.
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 25), 1), 100);
    const queue: Record<string, { total: number; items: { id: string; label: string | null; reviewStatus: string }[] }> = {};
    const errors: { entityType: string; code: string }[] = [];
    for (const entityTypeKey of SUPPORTED_REVIEW_ENTITY_TYPES) {
      const spec = PENDING_MODELS[entityTypeKey];
      if (!spec) {
        errors.push({ entityType: entityTypeKey, code: 'QUEUE_SPEC_MISSING' });
        continue;
      }
      try {
        const delegate = (prisma as unknown as Record<string, any>)[spec.model];
        if (!delegate?.findMany) {
          errors.push({ entityType: entityTypeKey, code: 'MODEL_UNAVAILABLE' });
          continue;
        }
        const where = { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } };
        const [total, rows] = await Promise.all([
          delegate.count ? delegate.count({ where }) : Promise.resolve(0),
          delegate.findMany({
            where,
            orderBy: { createdAt: 'asc' },
            take: limit,
            select: { id: true, [spec.label]: true, reviewStatus: true },
          }),
        ]);
        queue[entityTypeKey] = {
          total: Number(total ?? 0),
          items: (rows ?? []).map((row: any) => ({
            id: row.id,
            label: typeof row[spec.label] === 'string' ? row[spec.label] : null,
            reviewStatus: row.reviewStatus,
          })),
        };
      } catch (error) {
        console.error(`[admin/knowledge/review] pending queue query failed for ${entityTypeKey}`, error);
        errors.push({ entityType: entityTypeKey, code: 'QUEUE_QUERY_FAILED' });
      }
    }
    return ok({ supportedEntityTypes: SUPPORTED_REVIEW_ENTITY_TYPES, pending: queue, errors });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePlatformAdmin(request);
    const denied = authorizeReviewer(user);
    if (denied) return denied;

    const input = reviewSchema.parse(await readJson(request));
    if (!isKnowledgeEntityType(input.entityType)) {
      return fail(422, 'UNSUPPORTED_ENTITY_TYPE', `Unsupported review entity type: ${input.entityType}`, {
        supported: SUPPORTED_REVIEW_ENTITY_TYPES,
      });
    }

    let result;
    try {
      result = await reviewKnowledgeEntity(prisma, {
        entityType: input.entityType,
        entityId: input.entityId,
        decision: input.decision,
        reviewerId: user.id,
        reason: input.reason ?? null,
        comment: input.comment ?? null,
      });
    } catch (error) {
      const mapped = reviewError(error);
      if (mapped) return mapped;
      throw error;
    }

    await writeAudit({
      actorUserId: user.id,
      action: `clinical.knowledge.review.${input.decision.toLowerCase()}`,
      entity: input.entityType,
      entityId: input.entityId,
      metadata: {
        decision: input.decision,
        reviewStatus: result.reviewStatus,
        reviewerRole: user.platformRole,
        reviewerCredentialId: result.reviewer.credentialId ?? null,
        reviewerCredentialType: result.reviewer.credentialType ?? null,
        historyId: result.history?.id ?? null,
        entryHash: result.history?.entryHash ?? null,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      entityType: result.entityType,
      entityId: result.entityId,
      decision: result.decision,
      reviewStatus: result.reviewStatus,
      reviewedAt: result.reviewedAt,
      reviewer: result.reviewer,
      history: {
        id: result.history?.id ?? null,
        entryHash: result.history?.entryHash ?? null,
        previousHash: result.history?.previousHash ?? null,
        reviewerCredentialId: result.history?.reviewerCredentialId ?? null,
      },
    });
  } catch (error) {
    const mapped = reviewError(error);
    if (mapped) return mapped;
    return handleError(error);
  }
}
