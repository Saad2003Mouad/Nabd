import { createHash } from 'node:crypto';

/**
 * Clinical knowledge review + tamper-evident audit trail.
 *
 * This module is the only write path for review decisions on clinical
 * knowledge entities. Approval is deliberately strict:
 *  - the reviewer must exist and be active;
 *  - APPROVED decisions additionally require an active, verified, unexpired
 *    physician/pharmacist credential verified by a different user; a platform
 *    admin or compliance role alone can never approve clinical knowledge;
 *  - a written reason is mandatory for approval/rejection;
 *  - evidence-bearing entities need at least one APPROVED, SUPPORTS evidence
 *    record tied to a source version and an operationally allowed licence;
 *  - evidence records themselves need a source version and an operationally
 *    allowed licence;
 *  - links to evidence are preserved (never deleted) when review status changes.
 */

export type KnowledgeEntityType =
  | 'ActiveIngredient'
  | 'DrugProduct'
  | 'DrugBrand'
  | 'DrugInteraction'
  | 'DrugSafetyRule'
  | 'AllergyCrossReactivity'
  | 'DoseGuideline'
  | 'LaboratoryTest'
  | 'LaboratoryReferenceRange'
  | 'ClinicalCalculatorVersion'
  | 'GuidelineRecommendation'
  | 'ClinicalEvidenceRecord';

export type ReviewDecision = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export type ReviewHistoryLike = {
  id?: string;
  entityType: string;
  entityId: string;
  decision: string;
  reviewerId: string;
  reviewerCredentialId?: string | null;
  reviewedAt: Date | string;
  comment?: string | null;
  reason?: string | null;
  previousState?: unknown;
  nextState?: unknown;
  previousHash?: string | null;
  entryHash?: string | null;
};

export type ReviewChainVerification = {
  valid: boolean;
  checked: number;
  brokenAtId: string | null;
  brokenIndex: number | null;
  reason: string | null;
};

export class KnowledgeReviewError extends Error {
  code: string;
  details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'KnowledgeReviewError';
    this.code = code;
    this.details = details;
  }
}

const ENTITY_MODELS: Record<KnowledgeEntityType, string> = {
  ActiveIngredient: 'activeIngredient',
  DrugProduct: 'drugProduct',
  DrugBrand: 'drugBrand',
  DrugInteraction: 'drugInteraction',
  DrugSafetyRule: 'drugSafetyRule',
  AllergyCrossReactivity: 'allergyCrossReactivity',
  DoseGuideline: 'doseGuideline',
  LaboratoryTest: 'laboratoryTest',
  LaboratoryReferenceRange: 'laboratoryReferenceRange',
  ClinicalCalculatorVersion: 'clinicalCalculatorVersion',
  GuidelineRecommendation: 'guidelineRecommendation',
  ClinicalEvidenceRecord: 'clinicalEvidenceRecord',
};

const ENTITY_EVIDENCE_MODELS: Partial<Record<KnowledgeEntityType, { model: string; foreignKey: string }>> = {
  DrugInteraction: { model: 'drugInteractionEvidence', foreignKey: 'interactionId' },
  DrugSafetyRule: { model: 'drugSafetyRuleEvidence', foreignKey: 'ruleId' },
  AllergyCrossReactivity: { model: 'allergyCrossReactivityEvidence', foreignKey: 'crossReactivityId' },
  DoseGuideline: { model: 'doseGuidelineEvidence', foreignKey: 'guidelineId' },
  LaboratoryReferenceRange: { model: 'laboratoryReferenceEvidence', foreignKey: 'referenceRangeId' },
  ClinicalCalculatorVersion: { model: 'calculatorVersionEvidence', foreignKey: 'versionId' },
  GuidelineRecommendation: { model: 'guidelineRecommendationEvidence', foreignKey: 'recommendationId' },
};

export const SUPPORTED_REVIEW_ENTITY_TYPES = Object.keys(ENTITY_MODELS) as KnowledgeEntityType[];

export function isKnowledgeEntityType(value: string): value is KnowledgeEntityType {
  return Object.prototype.hasOwnProperty.call(ENTITY_MODELS, value);
}

/** Deterministic JSON with sorted object keys for stable hashing. */
export function canonicalJson(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null) return 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`;
}

export type ReviewHashInput = {
  entityType: string;
  entityId: string;
  decision: string;
  reviewerId: string;
  reviewerCredentialId?: string | null;
  reviewedAt: Date | string;
  comment?: string | null;
  reason?: string | null;
  previousState?: unknown;
  nextState?: unknown;
  previousHash?: string | null;
};

export const CLINICAL_APPROVAL_CREDENTIAL_TYPES = ['PHYSICIAN', 'PHARMACIST'] as const;

export type ClinicalReviewerCredentialLike = {
  id?: string | null;
  userId?: string | null;
  credentialType?: string | null;
  status?: string | null;
  licenseNumber?: string | null;
  issuingAuthority?: string | null;
  verifiedAt?: Date | string | null;
  verifiedById?: string | null;
  expiresAt?: Date | string | null;
  revokedAt?: Date | string | null;
};

/**
 * Evaluate whether a credential authorizes a clinical knowledge approval.
 * Fails closed on any missing, mismatched, unverified, revoked, self-verified
 * or expired field.
 */
export function evaluateClinicalReviewerCredential(
  credential: ClinicalReviewerCredentialLike | null | undefined,
  options?: { userId?: string; now?: Date },
): { eligible: boolean; reason: string | null } {
  if (!credential || !credential.id) return { eligible: false, reason: 'CREDENTIAL_REQUIRED' };
  const now = options?.now ?? new Date();
  if (options?.userId && credential.userId !== options.userId) return { eligible: false, reason: 'CREDENTIAL_REVIEWER_MISMATCH' };
  if (credential.status !== 'VERIFIED') return { eligible: false, reason: 'CREDENTIAL_NOT_VERIFIED' };
  if (!(CLINICAL_APPROVAL_CREDENTIAL_TYPES as readonly string[]).includes(String(credential.credentialType ?? ''))) {
    return { eligible: false, reason: 'CREDENTIAL_TYPE_NOT_CLINICAL' };
  }
  if (credential.revokedAt) return { eligible: false, reason: 'CREDENTIAL_REVOKED' };
  if (!credential.licenseNumber?.trim() || !credential.issuingAuthority?.trim()) {
    return { eligible: false, reason: 'CREDENTIAL_IDENTIFIERS_REQUIRED' };
  }
  const verifiedAt = credential.verifiedAt ? new Date(credential.verifiedAt) : null;
  if (!verifiedAt || Number.isNaN(verifiedAt.getTime()) || verifiedAt.getTime() > now.getTime()) {
    return { eligible: false, reason: 'CREDENTIAL_NOT_VERIFIED' };
  }
  if (!credential.verifiedById) return { eligible: false, reason: 'CREDENTIAL_VERIFIER_REQUIRED' };
  if (credential.userId && credential.verifiedById === credential.userId) {
    return { eligible: false, reason: 'CREDENTIAL_SELF_VERIFIED' };
  }
  const expiresAt = credential.expiresAt ? new Date(credential.expiresAt) : null;
  if (!expiresAt || Number.isNaN(expiresAt.getTime())) return { eligible: false, reason: 'CREDENTIAL_EXPIRY_REQUIRED' };
  if (expiresAt.getTime() <= now.getTime()) return { eligible: false, reason: 'CREDENTIAL_EXPIRED' };
  return { eligible: true, reason: null };
}

export function computeReviewEntryHash(input: ReviewHashInput): string {
  const reviewedAt = input.reviewedAt instanceof Date
    ? input.reviewedAt.toISOString()
    : new Date(input.reviewedAt).toISOString();
  const payload = {
    schema: 'nabd-clinical-review-hash-v1',
    entityType: input.entityType,
    entityId: input.entityId,
    decision: input.decision,
    reviewerId: input.reviewerId,
    reviewedAt,
    comment: input.comment ?? null,
    reason: input.reason ?? null,
    previousState: input.previousState ?? null,
    nextState: input.nextState ?? null,
    previousHash: input.previousHash ?? null,
    // Backward compatibility: entries recorded before reviewer credentials were
    // introduced keep the exact same hash payload when the id is absent.
    ...(input.reviewerCredentialId ? { reviewerCredentialId: input.reviewerCredentialId } : {}),
  };
  return createHash('sha256').update(canonicalJson(payload)).digest('hex');
}

export function verifyReviewChain(entries: ReviewHistoryLike[]): ReviewChainVerification {
  let expectedPreviousHash: string | null = null;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry.entryHash) {
      return {
        valid: false,
        checked: index + 1,
        brokenAtId: entry.id ?? null,
        brokenIndex: index,
        reason: 'MISSING_ENTRY_HASH',
      };
    }
    if ((entry.previousHash ?? null) !== expectedPreviousHash) {
      return {
        valid: false,
        checked: index + 1,
        brokenAtId: entry.id ?? null,
        brokenIndex: index,
        reason: 'PREVIOUS_HASH_MISMATCH',
      };
    }
    const expected = computeReviewEntryHash({
      entityType: entry.entityType,
      entityId: entry.entityId,
      decision: entry.decision,
      reviewerId: entry.reviewerId,
      reviewerCredentialId: entry.reviewerCredentialId ?? null,
      reviewedAt: entry.reviewedAt,
      comment: entry.comment,
      reason: entry.reason,
      previousState: entry.previousState,
      nextState: entry.nextState,
      previousHash: entry.previousHash,
    });
    if (expected !== entry.entryHash) {
      return {
        valid: false,
        checked: index + 1,
        brokenAtId: entry.id ?? null,
        brokenIndex: index,
        reason: 'ENTRY_HASH_MISMATCH',
      };
    }
    expectedPreviousHash = entry.entryHash;
  }
  return { valid: true, checked: entries.length, brokenAtId: null, brokenIndex: null, reason: null };
}

export type LicenseGateLike = {
  useType?: string | null;
  commercialUse?: string | null;
  redistribution?: string | null;
  operationalUseAllowed?: boolean | null;
  restrictionReason?: string | null;
  identifier?: string | null;
};

/**
 * Both the explicit operational flag AND the licence terms must allow use.
 * Unknown, non-commercial and prohibited/needs-review licences are always
 * blocked even if a flag were set incorrectly.
 */
export function licenseAllowsOperationalUse(license: LicenseGateLike | null | undefined): boolean {
  if (!license) return false;
  if (license.useType === 'UNKNOWN' || license.useType === 'NON_COMMERCIAL') return false;
  if (license.commercialUse === 'PROHIBITED' || license.commercialUse === 'NEEDS_REVIEW' || license.commercialUse === 'UNKNOWN') return false;
  return license.operationalUseAllowed === true;
}

export function licenseRestrictionText(license: LicenseGateLike | null | undefined): string {
  if (!license) return 'no licence record';
  if (license.useType === 'UNKNOWN') return 'licence use type is UNKNOWN (reuse not confirmed)';
  if (license.useType === 'NON_COMMERCIAL') return 'licence is NON_COMMERCIAL';
  if (license.commercialUse === 'PROHIBITED') return 'commercial use is PROHIBITED';
  if (license.commercialUse === 'NEEDS_REVIEW' || license.commercialUse === 'UNKNOWN') return 'commercial use requires review';
  if (license.operationalUseAllowed !== true) return license.restrictionReason || 'operationalUseAllowed is false';
  return 'allowed';
}

function getModel(db: any, entityType: KnowledgeEntityType) {
  const accessor = ENTITY_MODELS[entityType];
  const model = db?.[accessor];
  if (!model) throw new KnowledgeReviewError('REVIEW_MODEL_UNAVAILABLE', `Prisma model ${accessor} is not available on this client`);
  return model;
}

function decisionToStatus(decision: ReviewDecision) {
  switch (decision) {
    case 'APPROVED':
      return 'APPROVED';
    case 'REJECTED':
      return 'REJECTED';
    case 'EXPIRED':
      return 'EXPIRED';
    case 'SUBMITTED':
    default:
      return 'PENDING_REVIEW';
  }
}

export async function appendReviewHistory(tx: any, input: {
  entityType: KnowledgeEntityType;
  entityId: string;
  decision: ReviewDecision;
  reviewerId: string;
  reviewerCredentialId?: string | null;
  comment?: string | null;
  reason?: string | null;
  previousState?: unknown;
  nextState?: unknown;
  reviewedAt?: Date;
}) {
  const existing = await tx.clinicalReviewHistory.findFirst({
    where: { entityType: input.entityType, entityId: input.entityId },
    orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }],
    select: { entryHash: true },
  });
  const previousHash = existing?.entryHash ?? null;
  const reviewedAt = input.reviewedAt ?? new Date();
  const reviewerCredentialId = input.reviewerCredentialId ?? null;
  const entryHash = computeReviewEntryHash({
    entityType: input.entityType,
    entityId: input.entityId,
    decision: input.decision,
    reviewerId: input.reviewerId,
    reviewerCredentialId,
    reviewedAt,
    comment: input.comment ?? null,
    reason: input.reason ?? null,
    previousState: input.previousState ?? null,
    nextState: input.nextState ?? null,
    previousHash,
  });
  return tx.clinicalReviewHistory.create({
    data: {
      entityType: input.entityType,
      entityId: input.entityId,
      decision: input.decision,
      reviewerId: input.reviewerId,
      reviewerCredentialId,
      reviewedAt,
      comment: input.comment ?? null,
      reason: input.reason ?? null,
      previousState: input.previousState ?? null,
      nextState: input.nextState ?? null,
      previousHash,
      entryHash,
    },
  });
}

const EVIDENCE_INCLUDE = {
  source: true,
  sourceVersion: { include: { license: true } },
  license: true,
} as const;

export type LinkedEvidenceRow = {
  relation: string;
  notes?: string | null;
  evidence: any;
};

export async function getLinkedEvidence(db: any, entityType: KnowledgeEntityType, entityId: string): Promise<LinkedEvidenceRow[]> {
  const rows: LinkedEvidenceRow[] = [];
  const direct = ENTITY_EVIDENCE_MODELS[entityType];
  if (direct) {
    const delegate = db?.[direct.model];
    if (delegate?.findMany) {
      const found = await delegate.findMany({
        where: { [direct.foreignKey]: entityId },
        include: { evidence: { include: EVIDENCE_INCLUDE } },
      });
      for (const item of found ?? []) {
        if (item?.evidence) rows.push({ relation: item.relation, notes: item.notes ?? null, evidence: item.evidence });
      }
    }
  }
  if (db?.clinicalEvidenceLink?.findMany) {
    const generic = await db.clinicalEvidenceLink.findMany({
      where: { entityType, entityId },
      include: { evidence: { include: EVIDENCE_INCLUDE } },
    });
    for (const item of generic ?? []) {
      if (item?.evidence) rows.push({ relation: item.relation, notes: item.context ?? null, evidence: item.evidence });
    }
  }
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.evidence.id}:${row.relation}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function evidenceIsOperationallyApproved(evidence: any): boolean {
  if (!evidence || evidence.reviewStatus !== 'APPROVED' || !evidence.reviewedAt) return false;
  if (!evidence.sourceVersionId || !evidence.sourceVersion) return false;
  const license = evidence.license ?? evidence.sourceVersion?.license;
  return licenseAllowsOperationalUse(license);
}

async function assertEvidenceRecordApprovable(db: any, evidence: any) {
  if (!evidence) throw new KnowledgeReviewError('EVIDENCE_NOT_FOUND', 'Clinical evidence record was not found');
  if (!evidence.sourceVersionId || !evidence.sourceVersion) {
    throw new KnowledgeReviewError(
      'EVIDENCE_SOURCE_VERSION_REQUIRED',
      'Cannot approve clinical evidence without an exact source version reference',
      { evidenceId: evidence.id },
    );
  }
  const license = evidence.license ?? evidence.sourceVersion?.license;
  if (!license) {
    throw new KnowledgeReviewError('EVIDENCE_LICENSE_REQUIRED', 'Cannot approve clinical evidence without a source licence record', { evidenceId: evidence.id });
  }
  if (!licenseAllowsOperationalUse(license)) {
    throw new KnowledgeReviewError(
      'EVIDENCE_LICENSE_NOT_OPERATIONAL',
      `Operational use is not allowed by the source licence: ${licenseRestrictionText(license)}`,
      { evidenceId: evidence.id, licenseId: license.id ?? null },
    );
  }
}

async function assertEntityHasApprovedSupportingEvidence(db: any, entityType: KnowledgeEntityType, entityId: string) {
  const links = await getLinkedEvidence(db, entityType, entityId);
  const supporting = links.filter((row) => row.relation === 'SUPPORTS' && evidenceIsOperationallyApproved(row.evidence));
  if (!supporting.length) {
    throw new KnowledgeReviewError(
      'APPROVED_EVIDENCE_REQUIRED',
      'Cannot approve this entity without at least one APPROVED SUPPORTS evidence record backed by a source version and operationally allowed licence',
      { entityType, entityId, linkedEvidenceCount: links.length },
    );
  }
  return supporting;
}

export type ReviewKnowledgeInput = {
  entityType: KnowledgeEntityType | string;
  entityId: string;
  decision: ReviewDecision;
  reviewerId: string;
  reason?: string | null;
  comment?: string | null;
};

export async function reviewKnowledgeEntity(db: any, input: ReviewKnowledgeInput) {
  if (!isKnowledgeEntityType(input.entityType)) {
    throw new KnowledgeReviewError('UNSUPPORTED_ENTITY_TYPE', `Unsupported review entity type: ${input.entityType}`);
  }
  const entityType = input.entityType;
  const decision = input.decision;
  if (!['SUBMITTED', 'APPROVED', 'REJECTED', 'EXPIRED'].includes(decision)) {
    throw new KnowledgeReviewError('INVALID_DECISION', `Unsupported review decision: ${decision}`);
  }
  const reason = (input.reason ?? '').trim();
  const comment = input.comment?.trim() || null;
  if ((decision === 'APPROVED' || decision === 'REJECTED' || decision === 'EXPIRED') && reason.length < 3) {
    throw new KnowledgeReviewError('REVIEW_REASON_REQUIRED', 'A documented review reason is required for this decision');
  }
  if (!input.reviewerId) throw new KnowledgeReviewError('REVIEWER_REQUIRED', 'reviewerId is required');

  const model = getModel(db, entityType);
  const entity = await model.findUnique({
    where: { id: input.entityId },
    ...(entityType === 'ClinicalEvidenceRecord'
      ? { include: { license: true, sourceVersion: { include: { license: true } } } }
      : {}),
  });
  if (!entity) throw new KnowledgeReviewError('ENTITY_NOT_FOUND', `${entityType} ${input.entityId} was not found`);

  const reviewer = await db.user.findUnique({ where: { id: input.reviewerId }, select: { id: true, status: true, name: true, email: true } });
  if (!reviewer) throw new KnowledgeReviewError('REVIEWER_NOT_FOUND', 'Reviewer user was not found');
  if (reviewer.status && reviewer.status !== 'ACTIVE') {
    throw new KnowledgeReviewError('REVIEWER_INACTIVE', 'Reviewer user is not active');
  }

  const reviewedAt = new Date();
  let approvalCredential: ClinicalReviewerCredentialLike | null = null;
  if (decision === 'APPROVED') {
    const credentialDelegate = db?.clinicalReviewerCredential;
    if (!credentialDelegate?.findFirst) {
      throw new KnowledgeReviewError(
        'REVIEWER_CREDENTIAL_REQUIRED',
        'Clinical approval requires an active verified, unexpired physician or pharmacist credential; the credential store is unavailable',
        { reviewerId: input.reviewerId, reason: 'CREDENTIAL_STORE_UNAVAILABLE' },
      );
    }
    const credential = await credentialDelegate.findFirst({
      where: {
        userId: input.reviewerId,
        status: 'VERIFIED',
        credentialType: { in: [...CLINICAL_APPROVAL_CREDENTIAL_TYPES] },
        revokedAt: null,
      },
      orderBy: [{ expiresAt: 'desc' }],
      select: {
        id: true,
        userId: true,
        credentialType: true,
        status: true,
        licenseNumber: true,
        issuingAuthority: true,
        verifiedAt: true,
        verifiedById: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
    const eligibility = evaluateClinicalReviewerCredential(credential, { userId: input.reviewerId, now: reviewedAt });
    if (!eligibility.eligible) {
      throw new KnowledgeReviewError(
        'REVIEWER_CREDENTIAL_REQUIRED',
        'Clinical approval requires an active verified, unexpired physician or pharmacist credential verified by another user',
        { reviewerId: input.reviewerId, reason: eligibility.reason, credentialId: credential?.id ?? null },
      );
    }
    approvalCredential = credential;
    if (entityType === 'ClinicalEvidenceRecord') {
      await assertEvidenceRecordApprovable(db, entity);
    } else {
      await assertEntityHasApprovedSupportingEvidence(db, entityType, input.entityId);
    }
  }

  const nextStatus = decisionToStatus(decision);
  const nextReviewedAt = decision === 'SUBMITTED' ? null : reviewedAt;
  const previousState = { reviewStatus: entity.reviewStatus ?? null, reviewedAt: entity.reviewedAt ?? null };
  const nextState = { reviewStatus: nextStatus, reviewedAt: nextReviewedAt };

  const execute = async (tx: any) => {
    const txModel = getModel(tx, entityType);
    const updated = await txModel.update({
      where: { id: input.entityId },
      data: {
        reviewStatus: nextStatus,
        reviewedAt: nextReviewedAt,
      },
    });
    const history = await appendReviewHistory(tx, {
      entityType,
      entityId: input.entityId,
      decision,
      reviewerId: input.reviewerId,
      reviewerCredentialId: approvalCredential?.id ?? null,
      reason: reason || null,
      comment,
      previousState,
      nextState,
      reviewedAt,
    });
    return { updated, history };
  };

  const result = typeof db.$transaction === 'function'
    ? await db.$transaction(async (tx: any) => execute(tx))
    : await execute(db);
  return {
    entityType,
    entityId: input.entityId,
    decision,
    reviewStatus: nextStatus,
    reviewedAt: nextReviewedAt,
    reviewer: {
      id: reviewer.id,
      name: reviewer.name ?? null,
      credentialId: approvalCredential?.id ?? null,
      credentialType: approvalCredential?.credentialType ?? null,
    },
    history: result.history,
    entity: result.updated,
  };
}

export async function approveKnowledgeEntity(db: any, input: Omit<ReviewKnowledgeInput, 'decision'>) {
  return reviewKnowledgeEntity(db, { ...input, decision: 'APPROVED' });
}

export async function rejectKnowledgeEntity(db: any, input: Omit<ReviewKnowledgeInput, 'decision'>) {
  return reviewKnowledgeEntity(db, { ...input, decision: 'REJECTED' });
}

export async function submitKnowledgeEntity(db: any, input: Omit<ReviewKnowledgeInput, 'decision'>) {
  return reviewKnowledgeEntity(db, { ...input, decision: 'SUBMITTED' });
}

export async function getReviewHistory(db: any, entityType: KnowledgeEntityType | string, entityId: string) {
  if (!db?.clinicalReviewHistory?.findMany) return [];
  return db.clinicalReviewHistory.findMany({
    where: { entityType, entityId },
    orderBy: [{ reviewedAt: 'asc' }, { id: 'asc' }],
    include: {
      reviewer: { select: { id: true, name: true, email: true, platformRole: true } },
      reviewerCredential: { select: { id: true, credentialType: true, status: true, expiresAt: true } },
    },
  });
}

export async function verifyEntityReviewChain(db: any, entityType: KnowledgeEntityType | string, entityId: string) {
  const history = await getReviewHistory(db, entityType, entityId);
  const verification = verifyReviewChain(history);
  return { entityType, entityId, verification, entries: history };
}

export async function getKnowledgeProvenance(db: any, entityTypeInput: KnowledgeEntityType | string, entityId: string) {
  if (!isKnowledgeEntityType(entityTypeInput)) {
    throw new KnowledgeReviewError('UNSUPPORTED_ENTITY_TYPE', `Unsupported review entity type: ${entityTypeInput}`);
  }
  const entityType = entityTypeInput;
  const model = getModel(db, entityType);
  const entity = await model.findUnique({ where: { id: entityId } });
  if (!entity) throw new KnowledgeReviewError('ENTITY_NOT_FOUND', `${entityType} ${entityId} was not found`);

  const [linked, history, sourceIdentifiers] = await Promise.all([
    getLinkedEvidence(db, entityType, entityId),
    getReviewHistory(db, entityType, entityId),
    db?.sourceRecordIdentifier?.findMany
      ? db.sourceRecordIdentifier.findMany({
          where: { entityType, entityId },
          include: {
            source: { include: { licenses: true } },
            sourceVersion: { include: { license: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    entityType,
    entityId,
    entity: {
      id: entity.id,
      reviewStatus: entity.reviewStatus ?? null,
      reviewedAt: entity.reviewedAt ?? null,
      title: entity.title ?? entity.canonicalName ?? entity.name ?? null,
    },
    evidence: linked.map((row) => ({
      evidenceId: row.evidence.id,
      relation: row.relation,
      title: row.evidence.title,
      type: row.evidence.type,
      reviewStatus: row.evidence.reviewStatus,
      reviewedAt: row.evidence.reviewedAt,
      sourceName: row.evidence.source?.name ?? null,
      sourceKey: row.evidence.source?.key ?? null,
      sourceVersion: row.evidence.sourceVersion?.version ?? null,
      licenseIdentifier: (row.evidence.license ?? row.evidence.sourceVersion?.license)?.identifier ?? null,
      operationalUseAllowed: licenseAllowsOperationalUse(row.evidence.license ?? row.evidence.sourceVersion?.license),
      url: row.evidence.url ?? null,
      doi: row.evidence.doi ?? null,
      pmid: row.evidence.pmid ?? null,
      operationallyUsable: evidenceIsOperationallyApproved(row.evidence),
    })),
    sourceIdentifiers: sourceIdentifiers.map((row: any) => ({
      sourceKey: row.source?.key ?? null,
      sourceName: row.source?.name ?? null,
      sourceVersion: row.sourceVersion?.version ?? null,
      externalId: row.externalId,
      isPrimary: row.isPrimary,
    })),
    reviewHistory: history,
    chain: verifyReviewChain(history),
  };
}
