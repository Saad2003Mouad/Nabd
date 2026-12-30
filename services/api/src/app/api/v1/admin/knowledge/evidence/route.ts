import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { SUPPORTED_REVIEW_ENTITY_TYPES, isKnowledgeEntityType, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'COMPLIANCE']);

const linkSchema = z.object({
  mode: z.literal('link'),
  entityType: z.string().min(1).max(80),
  entityId: z.string().min(1).max(120),
  evidenceId: z.string().min(1).max(120),
  relation: z.enum(['SUPPORTS', 'CONTRADICTS', 'NEUTRAL', 'CONTEXT']).default('SUPPORTS'),
  context: z.string().trim().max(500).optional(),
});

const createEvidenceSchema = z.object({
  mode: z.literal('create'),
  sourceId: z.string().min(1).max(120),
  sourceVersionId: z.string().min(1).max(120),
  type: z.enum([
    'REGULATORY_LABEL',
    'SYSTEMATIC_REVIEW',
    'RANDOMIZED_TRIAL',
    'OBSERVATIONAL_STUDY',
    'GUIDELINE',
    'TEXTBOOK',
    'EXPERT_CONSENSUS',
    'DATASET',
    'OTHER',
  ]),
  title: z.string().trim().min(4).max(300),
  authors: z.string().trim().max(300).optional(),
  publisher: z.string().trim().max(200).optional(),
  url: z.string().trim().url().max(500).optional(),
  doi: z.string().trim().max(120).optional(),
  pmid: z.string().trim().max(60).optional(),
  evidenceLevel: z.string().trim().max(80).optional(),
  summary: z.string().trim().max(2000).optional(),
});

const bodySchema = z.discriminatedUnion('mode', [linkSchema, createEvidenceSchema]);

function denyIfUnauthorized(user: Awaited<ReturnType<typeof requirePlatformAdmin>>) {
  if (!user.platformRole || !ALLOWED_ROLES.has(user.platformRole)) {
    return fail(403, 'PERMISSION_DENIED', 'الوصول إلى مصادر وأدلة المعرفة يتطلب صلاحية مشرف منصة أو امتثال');
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const [sources, evidenceRecords] = await Promise.all([
      prisma.medicalSource.findMany({
        orderBy: { name: 'asc' },
        include: {
          licenses: true,
          versions: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: { license: true },
          },
        },
      }),
      prisma.clinicalEvidenceRecord.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          source: { select: { id: true, key: true, name: true } },
          sourceVersion: { select: { id: true, version: true, license: true } },
          license: true,
        },
      }),
    ]);

    return ok({ sources, evidenceRecords });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const input = bodySchema.parse(await readJson(request));

    if (input.mode === 'create') {
      const sourceVersion = await prisma.medicalSourceVersion.findFirst({
        where: { id: input.sourceVersionId, sourceId: input.sourceId },
        include: { source: { select: { id: true, licenses: { take: 1, select: { id: true } } } } },
      });
      if (!sourceVersion) {
        return fail(422, 'SOURCE_VERSION_NOT_FOUND', 'إصدار المصدر المحدد غير مرتبط بالمصدر أو غير موجود');
      }

      // New evidence always starts unapproved (PENDING_REVIEW) and requires human qualification.
      const created = await prisma.clinicalEvidenceRecord.create({
        data: {
          sourceId: input.sourceId,
          sourceVersionId: input.sourceVersionId,
          licenseId: sourceVersion.licenseId ?? sourceVersion.source.licenses[0]?.id ?? null,
          type: input.type,
          title: input.title,
          authors: input.authors || null,
          publisher: input.publisher || null,
          url: input.url || null,
          doi: input.doi || null,
          pmid: input.pmid || null,
          evidenceLevel: input.evidenceLevel || null,
          summary: input.summary || null,
          reviewStatus: 'PENDING_REVIEW',
          accessedAt: new Date(),
        },
      });

      await writeAudit({
        actorUserId: admin.id,
        action: 'clinical.evidence.created',
        entity: 'ClinicalEvidenceRecord',
        entityId: created.id,
        metadata: { sourceId: input.sourceId, sourceVersionId: input.sourceVersionId, type: created.type },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok({ evidence: created }, { status: 201 });
    }

    if (!isKnowledgeEntityType(input.entityType)) {
      return fail(422, 'UNSUPPORTED_ENTITY_TYPE', `Unsupported entity type: ${input.entityType}`, {
        supported: SUPPORTED_REVIEW_ENTITY_TYPES,
      });
    }

    const evidence = await prisma.clinicalEvidenceRecord.findUnique({ where: { id: input.evidenceId }, select: { id: true } });
    if (!evidence) return fail(404, 'EVIDENCE_NOT_FOUND', 'سجل الدليل غير موجود');

    const link = await prisma.clinicalEvidenceLink.upsert({
      where: {
        evidenceId_entityType_entityId_relation: {
          evidenceId: evidence.id,
          entityType: input.entityType,
          entityId: input.entityId,
          relation: input.relation,
        },
      },
      create: {
        evidenceId: evidence.id,
        entityType: input.entityType,
        entityId: input.entityId,
        relation: input.relation,
        context: input.context || null,
      },
      update: {
        context: input.context || null,
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'clinical.evidence.linked',
      entity: input.entityType,
      entityId: input.entityId,
      metadata: { evidenceId: evidence.id, relation: input.relation },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ link }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

const licensePatchSchema = z.object({
  licenseId: z.string().min(1).max(120),
  operationalUseAllowed: z.boolean(),
  useType: z.enum(['COMMERCIAL', 'NON_COMMERCIAL', 'INTERNAL_RESEARCH', 'PUBLIC_DOMAIN', 'CUSTOM', 'UNKNOWN']).optional(),
  commercialUse: z.enum(['UNKNOWN', 'ALLOWED', 'PROHIBITED', 'CONDITIONAL', 'NEEDS_REVIEW']).optional(),
  restrictionReason: z.string().trim().max(500).optional(),
});

/**
 * Authorize or pause operational use for a source license (SUPER_ADMIN / COMPLIANCE).
 * Enforces strict upstream non-commercial boundaries: NON_COMMERCIAL / PROHIBITED
 * datasets (e.g. DDInter, WHO ATC/DDD) cannot be enabled for commercial runtime use.
 */
export async function PATCH(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const input = licensePatchSchema.parse(await readJson(request));
    const existing = await prisma.medicalSourceLicense.findUnique({
      where: { id: input.licenseId },
      include: { source: { select: { id: true, key: true, name: true } } },
    });
    if (!existing) {
      return fail(404, 'LICENSE_NOT_FOUND', 'سجل الترخيص غير موجود');
    }

    if (
      existing.useType === 'NON_COMMERCIAL' ||
      existing.commercialUse === 'PROHIBITED'
    ) {
      if (input.operationalUseAllowed || input.commercialUse === 'ALLOWED') {
        return fail(
          422,
          'NON_COMMERCIAL_LICENSE_LOCKED',
          'لا يمكن ترقية مصدر مقيد بالاستخدام غير التجاري (DDInter / WHO ATC) إلى التشغيل التجاري بدون ترخيص تجاري جديد من المصدر.',
        );
      }
    }

    const nextUseType = input.useType ?? existing.useType;
    const nextCommercial = input.commercialUse ?? existing.commercialUse;

    if (
      input.operationalUseAllowed &&
      (nextUseType === 'UNKNOWN' || nextUseType === 'NON_COMMERCIAL' || nextUseType === 'INTERNAL_RESEARCH' || nextCommercial !== 'ALLOWED')
    ) {
      return fail(
        422,
        'LICENSE_TERMS_REVIEW_REQUIRED',
        'يجب توثيق نوع الترخيص والسماح التجاري قبل تفعيل المصدر تشغيليًا.',
      );
    }

    const updated = await prisma.medicalSourceLicense.update({
      where: { id: existing.id },
      data: {
        operationalUseAllowed: input.operationalUseAllowed,
        useType: nextUseType,
        commercialUse: nextCommercial,
        restrictionReason: input.restrictionReason !== undefined ? input.restrictionReason || null : existing.restrictionReason,
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: input.operationalUseAllowed ? 'clinical.license.operational_enabled' : 'clinical.license.operational_paused',
      entity: 'MedicalSourceLicense',
      entityId: updated.id,
      metadata: {
        sourceKey: existing.source?.key ?? null,
        useType: updated.useType,
        commercialUse: updated.commercialUse,
        operationalUseAllowed: updated.operationalUseAllowed,
        restrictionReason: updated.restrictionReason,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
      mandatory: true,
    });

    return ok({ license: updated });
  } catch (error) {
    return handleError(error);
  }
}
