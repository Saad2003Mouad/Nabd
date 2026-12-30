import test from 'node:test';
import assert from 'node:assert/strict';

import {
  KnowledgeReviewError,
  canonicalJson,
  computeReviewEntryHash,
  evaluateClinicalReviewerCredential,
  evidenceIsOperationallyApproved,
  getKnowledgeProvenance,
  getReviewHistory,
  licenseAllowsOperationalUse,
  reviewKnowledgeEntity,
  verifyEntityReviewChain,
  verifyReviewChain,
} from '../../../packages/core/src/clinical/knowledge-review';
import { loadApprovedMedicationKnowledge } from '../../../packages/core/src/clinical/medication-safety-knowledge';
import {
  buildMedicationSafety,
  extractDrugIngredients,
  normalizeDrugName,
  normalizeProductAlias,
  productStrengthTokens,
} from '../../../packages/core/src/clinical/medication-safety';
import { buildLabIntelligence, loadApprovedLabKnowledge, parseNumericLabValue, parseReferenceRange } from '../../../packages/core/src/clinical/labs';
import { buildClinicalIntelligence } from '../../../packages/core/src/clinical/cds';
import {
  ClinicalCalculationError,
  calculatorRegistryVersionUsable,
  computeCalculator,
  getCalculator,
  listCalculators,
  validateCalculatorInputs,
} from '../../../packages/core/src/clinical/calculators';
import { planCalculator } from '../seed-calculators';

// ---------------------------------------------------------------------------
// Small in-memory Prisma double for review + knowledge-loader tests
// ---------------------------------------------------------------------------

type License = {
  id: string;
  identifier?: string;
  useType: string;
  commercialUse: string;
  redistribution: string;
  operationalUseAllowed: boolean;
  restrictionReason?: string | null;
};

type Evidence = Record<string, any> & {
  id: string;
  title: string;
  type: string;
  reviewStatus: string;
  reviewedAt: Date | null;
  sourceId?: string | null;
  sourceVersionId?: string | null;
  licenseId?: string | null;
  url?: string | null;
};

function matchesWhere(row: Record<string, any>, where: Record<string, any> | undefined): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    if (expected === undefined) continue;
    const actual = row[key];
    if (expected === null) {
      if (actual !== null && actual !== undefined) return false;
      continue;
    }
    if (typeof expected === 'object' && !(expected instanceof Date) && !Array.isArray(expected)) {
      if ('not' in expected) {
        if (actual === expected.not) return false;
        continue;
      }
      if ('in' in expected) {
        if (!(expected.in as unknown[]).includes(actual)) return false;
        continue;
      }
      if (Array.isArray(actual) || (actual && typeof actual === 'object')) {
        if (!matchesWhere(actual, expected)) return false;
        continue;
      }
      if (actual !== expected) return false;
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

function createFakeDb() {
  const users = new Map<string, any>();
  const licenses = new Map<string, License>();
  const sources = new Map<string, any>();
  const sourceVersions = new Map<string, any>();
  const evidence = new Map<string, Evidence>();
  const ingredients = new Map<string, any>();
  const products = new Map<string, any>();
  const brands = new Map<string, any>();
  const interactions = new Map<string, any>();
  const safetyRules = new Map<string, any>();
  const crossReactivities = new Map<string, any>();
  const doseGuidelines = new Map<string, any>();
  const calculatorVersions = new Map<string, any>();
  const guidelines = new Map<string, any>();
  const interactionEvidence: any[] = [];
  const safetyRuleEvidence: any[] = [];
  const crossReactivityEvidence: any[] = [];
  const doseGuidelineEvidence: any[] = [];
  const doseAdjustments: any[] = [];
  const calculatorEvidence: any[] = [];
  const guidelineEvidence: any[] = [];
  const evidenceLinks: any[] = [];
  const reviewHistory: any[] = [];
  const sourceIdentifiers: any[] = [];
  const reviewerCredentials = new Map<string, any>();
  let historySeq = 0;

  const enrichEvidence = (row: Evidence | undefined) => {
    if (!row) return null;
    const license = row.licenseId ? licenses.get(row.licenseId) ?? null : null;
    const sourceVersion = row.sourceVersionId ? sourceVersions.get(row.sourceVersionId) : null;
    const svLicense = sourceVersion?.licenseId ? licenses.get(sourceVersion.licenseId) ?? null : null;
    const source = row.sourceId ? sources.get(row.sourceId) ?? null : null;
    return {
      ...row,
      license,
      source,
      sourceVersion: sourceVersion ? { ...sourceVersion, license: svLicense } : null,
    };
  };

  const enrichHistory = (row: any) => ({
    ...row,
    reviewer: users.get(row.reviewerId) ?? null,
  });

  const model = (table: Map<string, any>, kind: string) => ({
    findUnique: async ({ where }: any) => {
      const row = table.get(where.id);
      if (!row) return null;
      if (kind === 'evidence') return enrichEvidence(row);
      return { ...row };
    },
    findMany: async ({ where, orderBy }: any = {}) => {
      let rows = [...table.values()].filter((row) => matchesWhere(row, where));
      if (orderBy) {
        const keys = Array.isArray(orderBy) ? orderBy : [orderBy];
        rows.sort((a, b) => {
          for (const order of keys) {
            const [field, direction] = Object.entries(order)[0] as [string, string];
            const av = a[field] instanceof Date ? a[field].getTime() : a[field];
            const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
            if (av === bv) continue;
            return (av < bv ? -1 : 1) * (direction === 'desc' ? -1 : 1);
          }
          return 0;
        });
      }
      if (kind === 'evidence') return rows.map((row) => enrichEvidence(row));
      return rows.map((row) => ({ ...row }));
    },
    findFirst: async ({ where, orderBy }: any = {}) => {
      const rows = [...table.values()].filter((row) => matchesWhere(row, where));
      rows.sort((a, b) => {
        const direction = Array.isArray(orderBy)
          ? (Object.values(orderBy[0] ?? {})[0] as string)
          : (Object.values(orderBy ?? {})[0] as string);
        const aTime = a.reviewedAt instanceof Date ? a.reviewedAt.getTime() : 0;
        const bTime = b.reviewedAt instanceof Date ? b.reviewedAt.getTime() : 0;
        if (aTime === bTime) return String(b.id).localeCompare(String(a.id)) * (direction === 'desc' ? 1 : -1);
        return (aTime < bTime ? -1 : 1) * (direction === 'desc' ? -1 : 1);
      });
      return rows[0] ? { ...rows[0] } : null;
    },
    update: async ({ where, data }: any) => {
      const row = table.get(where.id);
      if (!row) throw new Error(`${kind} ${where.id} not found`);
      Object.assign(row, data);
      return { ...row };
    },
    create: async ({ data }: any) => {
      const row = { ...data };
      if (kind === 'history') {
        historySeq += 1;
        row.id = row.id ?? `hist_${historySeq}`;
        reviewHistory.push(row);
        return { ...row };
      }
      row.id = row.id ?? `${kind}_${table.size + 1}`;
      table.set(row.id, row);
      return { ...row };
    },
    count: async ({ where }: any = {}) => [...table.values()].filter((row) => matchesWhere(row, where)).length,
  });

  const interactionEvidenceModel = {
    findMany: async ({ where }: any = {}) =>
      interactionEvidence
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({ ...row, evidence: enrichEvidence(evidence.get(row.evidenceId)) })),
  };
  const safetyRuleEvidenceModel = {
    findMany: async ({ where }: any = {}) =>
      safetyRuleEvidence
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({ ...row, evidence: enrichEvidence(evidence.get(row.evidenceId)) })),
  };
  const calculatorEvidenceModel = {
    findMany: async ({ where }: any = {}) =>
      calculatorEvidence
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({ ...row, evidence: enrichEvidence(evidence.get(row.evidenceId)) })),
  };
  const guidelineEvidenceModel = {
    findMany: async ({ where }: any = {}) =>
      guidelineEvidence
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({ ...row, evidence: enrichEvidence(evidence.get(row.evidenceId)) })),
  };
  const evidenceLinkModel = {
    findMany: async ({ where }: any = {}) =>
      evidenceLinks
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({ ...row, evidence: enrichEvidence(evidence.get(row.evidenceId)) })),
  };
  const sourceIdentifierModel = {
    findMany: async ({ where }: any = {}) =>
      sourceIdentifiers
        .filter((row) => matchesWhere(row, where))
        .map((row) => {
          const source = sources.get(row.sourceId) ?? null;
          const sourceVersion = sourceVersions.get(row.sourceVersionId) ?? null;
          const license = sourceVersion?.licenseId ? licenses.get(sourceVersion.licenseId) ?? null : null;
          return {
            ...row,
            source: source ? { ...source, licenses: [...licenses.values()].filter((item) => item.id === source.licenseId) } : null,
            sourceVersion: sourceVersion ? { ...sourceVersion, license } : null,
          };
        }),
  };

  const interactionModel = {
    findMany: async ({ where, ...rest }: any = {}) => {
      void rest;
      const rows = [...interactions.values()].filter((row) => matchesWhere(row, where));
      return rows.map((row) => ({
        ...row,
        ingredientA: ingredients.get(row.ingredientAId) ?? null,
        ingredientB: ingredients.get(row.ingredientBId) ?? null,
        evidence: interactionEvidence
          .filter((link) => link.interactionId === row.id)
          .map((link) => ({ ...link, evidence: enrichEvidence(evidence.get(link.evidenceId)) })),
      }));
    },
  };
  const safetyRuleModel = {
    findMany: async ({ where }: any = {}) => {
      const rows = [...safetyRules.values()].filter((row) => matchesWhere(row, where));
      return rows.map((row) => ({
        ...row,
        ingredient: row.ingredientId ? ingredients.get(row.ingredientId) ?? null : null,
        product: row.productId ? products.get(row.productId) ?? null : null,
        evidence: safetyRuleEvidence
          .filter((link) => link.ruleId === row.id)
          .map((link) => ({ ...link, evidence: enrichEvidence(evidence.get(link.evidenceId)) })),
      }));
    },
  };
  const activeIngredientModel = {
    findMany: async ({ where }: any = {}) =>
      [...ingredients.values()].filter((row) => matchesWhere(row, where)).map((row) => ({ ...row })),
    findUnique: async ({ where }: any) => {
      const row = ingredients.get(where.id);
      return row ? { ...row } : null;
    },
    update: async ({ where, data }: any) => {
      const row = ingredients.get(where.id);
      if (!row) throw new Error('ingredient not found');
      Object.assign(row, data);
      return { ...row };
    },
  };
  const drugProductModel = {
    findMany: async ({ where }: any = {}) =>
      [...products.values()].filter((row) => matchesWhere(row, where)).map((row) => ({
        ...row,
        brand: row.brandId ? brands.get(row.brandId) ?? null : null,
        ingredients: (row.ingredientLinks ?? []).map((link: any) => ({
          ingredientId: link.ingredientId,
          ingredient: ingredients.get(link.ingredientId) ?? null,
        })),
      })),
    findUnique: async ({ where }: any) => {
      const row = products.get(where.id);
      return row ? { ...row } : null;
    },
    update: async ({ where, data }: any) => {
      const row = products.get(where.id);
      if (!row) throw new Error('product not found');
      Object.assign(row, data);
      return { ...row };
    },
  };
  const simpleReviewModel = (table: Map<string, any>, kind: string) => ({
    findUnique: async ({ where }: any) => {
      const row = table.get(where.id);
      return row ? { ...row } : null;
    },
    update: async ({ where, data }: any) => {
      const row = table.get(where.id);
      if (!row) throw new Error(`${kind} not found`);
      Object.assign(row, data);
      return { ...row };
    },
  });
  const reviewModel = (table: Map<string, any>, kind: string) => ({
    findUnique: async ({ where }: any) => {
      const row = table.get(where.id);
      return row ? { ...row } : null;
    },
    update: async ({ where, data }: any) => {
      const row = table.get(where.id);
      if (!row) throw new Error(`${kind} not found`);
      Object.assign(row, data);
      return { ...row };
    },
  });
  const userModel = {
    findUnique: async ({ where }: any) => {
      const row = users.get(where.id);
      return row ? { ...row } : null;
    },
  };
  const reviewerCredentialModel = {
    findFirst: async ({ where, orderBy }: any = {}) => {
      const rows = [...reviewerCredentials.values()].filter((row) => matchesWhere(row, where));
      if (orderBy) {
        const keys = Array.isArray(orderBy) ? orderBy : [orderBy];
        rows.sort((a, b) => {
          for (const order of keys) {
            const [field, direction] = Object.entries(order)[0] as [string, string];
            const time = (value: unknown) => (value ? new Date(value as string | Date).getTime() : 0);
            const av = field.endsWith('At') ? time(a[field]) : a[field];
            const bv = field.endsWith('At') ? time(b[field]) : b[field];
            if (av === bv) continue;
            return (av < bv ? -1 : 1) * (direction === 'desc' ? -1 : 1);
          }
          return 0;
        });
      }
      return rows[0] ? { ...rows[0] } : null;
    },
    findMany: async ({ where }: any = {}) =>
      [...reviewerCredentials.values()].filter((row) => matchesWhere(row, where)).map((row) => ({ ...row })),
    create: async ({ data }: any) => {
      const row = { ...data, id: data.id ?? `cred_${reviewerCredentials.size + 1}` };
      reviewerCredentials.set(row.id, row);
      return { ...row };
    },
    update: async ({ where, data }: any) => {
      const row = reviewerCredentials.get(where.id);
      if (!row) throw new Error('credential not found');
      Object.assign(row, data);
      return { ...row };
    },
  };
  const historyModel = {
    findFirst: async ({ where }: any = {}) => {
      const rows = reviewHistory.filter((row) => matchesWhere(row, where));
      rows.sort((a, b) => {
        const at = a.reviewedAt instanceof Date ? a.reviewedAt.getTime() : 0;
        const bt = b.reviewedAt instanceof Date ? b.reviewedAt.getTime() : 0;
        if (at === bt) return String(b.id).localeCompare(String(a.id));
        return bt - at;
      });
      return rows[0] ? { ...rows[0] } : null;
    },
    findMany: async ({ where }: any = {}) => {
      const rows = reviewHistory.filter((row) => matchesWhere(row, where));
      rows.sort((a, b) => {
        const at = a.reviewedAt instanceof Date ? a.reviewedAt.getTime() : 0;
        const bt = b.reviewedAt instanceof Date ? b.reviewedAt.getTime() : 0;
        if (at === bt) return String(a.id).localeCompare(String(b.id));
        return at - bt;
      });
      return rows.map(enrichHistory);
    },
    create: async ({ data }: any) => {
      historySeq += 1;
      const row = { ...data, id: data.id ?? `hist_${historySeq}` };
      reviewHistory.push(row);
      return { ...row };
    },
  };

  const db: any = {
    user: userModel,
    clinicalReviewerCredential: reviewerCredentialModel,
    clinicalReviewHistory: historyModel,
    clinicalEvidenceRecord: model(evidence, 'evidence'),
    activeIngredient: activeIngredientModel,
    drugProduct: drugProductModel,
    drugBrand: simpleReviewModel(brands, 'brand'),
    drugInteraction: reviewModel(interactions, 'interaction'),
    drugSafetyRule: simpleReviewModel(safetyRules, 'rule'),
    clinicalCalculatorVersion: simpleReviewModel(calculatorVersions, 'calculatorVersion'),
    guidelineRecommendation: simpleReviewModel(guidelines, 'guideline'),
    drugInteractionEvidence: interactionEvidenceModel,
    drugSafetyRuleEvidence: safetyRuleEvidenceModel,
    calculatorVersionEvidence: calculatorEvidenceModel,
    guidelineRecommendationEvidence: guidelineEvidenceModel,
    clinicalEvidenceLink: evidenceLinkModel,
    sourceRecordIdentifier: sourceIdentifierModel,
    $transaction: async (callback: (tx: any) => Promise<any>) => callback(db),
  };

  // Loader needs dedicated combined models for interaction/safety rule.
  db.drugInteraction = {
    ...reviewModel(interactions, 'interaction'),
    findMany: interactionModel.findMany,
    count: async ({ where }: any = {}) => [...interactions.values()].filter((row) => matchesWhere(row, where)).length,
  };
  db.drugSafetyRule = {
    ...simpleReviewModel(safetyRules, 'rule'),
    findMany: safetyRuleModel.findMany,
    count: async ({ where }: any = {}) => [...safetyRules.values()].filter((row) => matchesWhere(row, where)).length,
  };
  db.allergyCrossReactivity = {
    findMany: async ({ where }: any = {}) =>
      [...crossReactivities.values()]
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({
          ...row,
          ingredientA: ingredients.get(row.ingredientAId) ?? null,
          ingredientB: ingredients.get(row.ingredientBId) ?? null,
          evidence: crossReactivityEvidence
            .filter((link) => link.crossReactivityId === row.id)
            .map((link) => ({ ...link, evidence: enrichEvidence(evidence.get(link.evidenceId)) })),
        })),
    count: async ({ where }: any = {}) => [...crossReactivities.values()].filter((row) => matchesWhere(row, where)).length,
  };
  db.doseGuideline = {
    findMany: async ({ where }: any = {}) =>
      [...doseGuidelines.values()]
        .filter((row) => matchesWhere(row, where))
        .map((row) => ({
          ...row,
          ingredient: row.ingredientId ? ingredients.get(row.ingredientId) ?? null : null,
          product: row.productId ? products.get(row.productId) ?? null : null,
          adjustments: doseAdjustments.filter((adj) => adj.guidelineId === row.id && adj.reviewStatus === 'APPROVED'),
          evidence: doseGuidelineEvidence
            .filter((link) => link.guidelineId === row.id)
            .map((link) => ({ ...link, evidence: enrichEvidence(evidence.get(link.evidenceId)) })),
        })),
    count: async ({ where }: any = {}) => [...doseGuidelines.values()].filter((row) => matchesWhere(row, where)).length,
  };
  (fakeStoreAlias => {
    void fakeStoreAlias;
  })(crossReactivities);

  return {
    db,
    stores: {
      users,
      licenses,
      sources,
      sourceVersions,
      evidence,
      ingredients,
      products,
      brands,
      interactions,
      safetyRules,
      crossReactivities,
      doseGuidelines,
      calculatorVersions,
      guidelines,
      interactionEvidence,
      safetyRuleEvidence,
      crossReactivityEvidence,
      doseGuidelineEvidence,
      doseAdjustments,
      calculatorEvidence,
      guidelineEvidence,
      evidenceLinks,
      reviewHistory,
      sourceIdentifiers,
      reviewerCredentials,
    },
  };
}

const ALLOWED_LICENSE: License = {
  id: 'lic_allowed',
  identifier: 'PUBLIC-DOMAIN',
  useType: 'PUBLIC_DOMAIN',
  commercialUse: 'ALLOWED',
  redistribution: 'ALLOWED',
  operationalUseAllowed: true,
};

const BLOCKED_LICENSE: License = {
  id: 'lic_blocked',
  identifier: 'UNKNOWN',
  useType: 'UNKNOWN',
  commercialUse: 'NEEDS_REVIEW',
  redistribution: 'UNKNOWN',
  operationalUseAllowed: false,
  restrictionReason: 'license terms not verified',
};

function seedReviewFixture() {
  const fake = createFakeDb();
  const { stores } = fake;
  stores.users.set('usr_admin', {
    id: 'usr_admin',
    name: 'Reviewer Admin',
    email: 'reviewer@example.org',
    status: 'ACTIVE',
    platformRole: 'COMPLIANCE',
  });
  stores.users.set('usr_inactive', {
    id: 'usr_inactive',
    name: 'Inactive Reviewer',
    email: 'inactive@example.org',
    status: 'SUSPENDED',
    platformRole: 'COMPLIANCE',
  });
  stores.users.set('usr_verifier', {
    id: 'usr_verifier',
    name: 'Credential Verifier',
    email: 'verifier@example.org',
    status: 'ACTIVE',
    platformRole: 'SUPER_ADMIN',
  });
  stores.reviewerCredentials.set('cred_admin', {
    id: 'cred_admin',
    userId: 'usr_admin',
    credentialType: 'PHARMACIST',
    status: 'VERIFIED',
    licenseNumber: 'PHARM-2026-001',
    issuingAuthority: 'National Pharmacy Board',
    countryCode: 'YE',
    verifiedAt: new Date('2026-01-05T00:00:00.000Z'),
    verifiedById: 'usr_verifier',
    expiresAt: new Date('2030-01-05T00:00:00.000Z'),
    revokedAt: null,
  });
  stores.licenses.set(ALLOWED_LICENSE.id, { ...ALLOWED_LICENSE });
  stores.licenses.set(BLOCKED_LICENSE.id, { ...BLOCKED_LICENSE });
  stores.sources.set('src_rxnorm', { id: 'src_rxnorm', key: 'rxnorm', name: 'RxNorm', publisher: 'NLM', licenseId: ALLOWED_LICENSE.id });
  stores.sourceVersions.set('sv_allowed', { id: 'sv_allowed', version: '2026-01', sourceId: 'src_rxnorm', licenseId: ALLOWED_LICENSE.id });
  stores.sourceVersions.set('sv_blocked', { id: 'sv_blocked', version: '2026-02', sourceId: 'src_rxnorm', licenseId: BLOCKED_LICENSE.id });

  stores.ingredients.set('ing_a', { id: 'ing_a', canonicalName: 'Warfarin', normalizedName: 'warfarin', reviewStatus: 'PENDING_REVIEW', reviewedAt: null, synonyms: [] });
  stores.ingredients.set('ing_b', { id: 'ing_b', canonicalName: 'Aspirin', normalizedName: 'aspirin', reviewStatus: 'PENDING_REVIEW', reviewedAt: null, synonyms: [] });
  stores.evidence.set('ev_ok', {
    id: 'ev_ok',
    title: 'Approved interaction evidence',
    type: 'GUIDELINE',
    reviewStatus: 'PENDING_REVIEW',
    reviewedAt: null,
    sourceId: 'src_rxnorm',
    sourceVersionId: 'sv_allowed',
    licenseId: ALLOWED_LICENSE.id,
    url: 'https://example.org/evidence/ev_ok',
  });
  stores.evidence.set('ev_blocked', {
    id: 'ev_blocked',
    title: 'Blocked-license evidence',
    type: 'STUDY',
    reviewStatus: 'PENDING_REVIEW',
    reviewedAt: null,
    sourceId: 'src_rxnorm',
    sourceVersionId: 'sv_blocked',
    licenseId: BLOCKED_LICENSE.id,
  });
  stores.evidence.set('ev_no_version', {
    id: 'ev_no_version',
    title: 'Evidence without source version',
    type: 'OTHER',
    reviewStatus: 'PENDING_REVIEW',
    reviewedAt: null,
    sourceId: null,
    sourceVersionId: null,
    licenseId: ALLOWED_LICENSE.id,
  });
  stores.interactions.set('int_ab', {
    id: 'int_ab',
    ingredientAId: 'ing_a',
    ingredientBId: 'ing_b',
    severity: 'MAJOR',
    description: 'Bleeding risk increased.',
    management: 'Avoid combination unless specifically indicated.',
    reviewStatus: 'PENDING_REVIEW',
    reviewedAt: null,
  });
  stores.interactionEvidence.push({ id: 'ie_1', interactionId: 'int_ab', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  stores.evidenceLinks.push({ id: 'el_ing_a', evidenceId: 'ev_ok', entityType: 'ActiveIngredient', entityId: 'ing_a', relation: 'SUPPORTS', context: null });

  return fake;
}

async function expectReviewError(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof KnowledgeReviewError, `expected KnowledgeReviewError, got ${String(error)}`);
    assert.equal(error.code, code);
    return true;
  });
}

// ---------------------------------------------------------------------------
// License gate
// ---------------------------------------------------------------------------

test('license gate requires explicit operational flag and acceptable terms', () => {
  assert.equal(licenseAllowsOperationalUse(null), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'PUBLIC_DOMAIN', commercialUse: 'ALLOWED', operationalUseAllowed: false }), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'PUBLIC_DOMAIN', commercialUse: 'ALLOWED', operationalUseAllowed: true }), true);
  assert.equal(licenseAllowsOperationalUse({ useType: 'UNKNOWN', commercialUse: 'ALLOWED', operationalUseAllowed: true }), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'NON_COMMERCIAL', commercialUse: 'ALLOWED', operationalUseAllowed: true }), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'COMMERCIAL', commercialUse: 'PROHIBITED', operationalUseAllowed: true }), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'COMMERCIAL', commercialUse: 'NEEDS_REVIEW', operationalUseAllowed: true }), false);
  assert.equal(licenseAllowsOperationalUse({ useType: 'COMMERCIAL', commercialUse: 'UNKNOWN', operationalUseAllowed: true }), false);
});

test('evidence operational approval requires APPROVED status, review date, source version and allowed license', async () => {
  const fake = seedReviewFixture();
  fake.stores.evidence.set('ev_approved', {
    id: 'ev_approved',
    title: 'Approved',
    type: 'GUIDELINE',
    reviewStatus: 'APPROVED',
    reviewedAt: new Date('2026-01-01T00:00:00Z'),
    sourceVersionId: 'sv_allowed',
    licenseId: ALLOWED_LICENSE.id,
  });
  const db = fake.db;
  const approved = (await db.clinicalEvidenceRecord.findUnique({ where: { id: 'ev_approved' } })) as any;
  assert.equal(evidenceIsOperationallyApproved(approved), true);

  const pending = (await db.clinicalEvidenceRecord.findUnique({ where: { id: 'ev_ok' } })) as any;
  assert.equal(evidenceIsOperationallyApproved(pending), false);

  const missingVersion = await db.clinicalEvidenceRecord.findUnique({ where: { id: 'ev_no_version' } });
  assert.equal(evidenceIsOperationallyApproved(missingVersion), false);
});

// ---------------------------------------------------------------------------
// Review chain hashing
// ---------------------------------------------------------------------------

test('review hash chain detects missing hash, previous hash mismatch, and content tampering', () => {
  const reviewedAt = new Date('2026-02-01T10:00:00.000Z');
  const first = {
    id: 'h1',
    entityType: 'DrugInteraction',
    entityId: 'int_ab',
    decision: 'SUBMITTED',
    reviewerId: 'usr_admin',
    reviewedAt,
    comment: null,
    reason: null,
    previousState: { reviewStatus: 'IMPORTED', reviewedAt: null },
    nextState: { reviewStatus: 'PENDING_REVIEW', reviewedAt: null },
    previousHash: null,
    entryHash: '',
  };
  first.entryHash = computeReviewEntryHash(first);
  const second = {
    id: 'h2',
    entityType: 'DrugInteraction',
    entityId: 'int_ab',
    decision: 'APPROVED',
    reviewerId: 'usr_admin',
    reviewedAt: new Date('2026-02-02T10:00:00.000Z'),
    comment: 'Reviewed against label',
    reason: 'Approved by clinical reviewer',
    previousState: { reviewStatus: 'PENDING_REVIEW', reviewedAt: null },
    nextState: { reviewStatus: 'APPROVED', reviewedAt: new Date('2026-02-02T10:00:00.000Z') },
    previousHash: first.entryHash,
    entryHash: '',
  };
  second.entryHash = computeReviewEntryHash(second);

  assert.deepEqual(verifyReviewChain([first, second]), { valid: true, checked: 2, brokenAtId: null, brokenIndex: null, reason: null });
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');

  assert.deepEqual(verifyReviewChain([{ ...first, entryHash: null }]).reason, 'MISSING_ENTRY_HASH');
  assert.deepEqual(verifyReviewChain([second]).reason, 'PREVIOUS_HASH_MISMATCH');
  assert.deepEqual(verifyReviewChain([first, { ...second, reason: 'Tampered reason' }]).reason, 'ENTRY_HASH_MISMATCH');
  assert.equal(verifyReviewChain([first, { ...second, reviewedAt: new Date('2026-02-03T10:00:00.000Z') }]).valid, false);
});

// ---------------------------------------------------------------------------
// Review workflow gates
// ---------------------------------------------------------------------------

test('reviewer credential eligibility fails closed for missing, invalid, expired and self-verified credentials', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  const base = {
    id: 'cred_1',
    userId: 'usr_1',
    credentialType: 'PHARMACIST',
    status: 'VERIFIED',
    licenseNumber: 'LIC-1',
    issuingAuthority: 'Board',
    verifiedAt: new Date('2026-01-01T00:00:00Z'),
    verifiedById: 'usr_verifier',
    expiresAt: new Date('2030-01-01T00:00:00Z'),
    revokedAt: null,
  };
  assert.equal(evaluateClinicalReviewerCredential(base, { userId: 'usr_1', now }).eligible, true);
  assert.equal(evaluateClinicalReviewerCredential({ ...base, credentialType: 'PHYSICIAN' }, { userId: 'usr_1', now }).eligible, true);
  assert.equal(evaluateClinicalReviewerCredential(null, { userId: 'usr_1', now }).reason, 'CREDENTIAL_REQUIRED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, userId: 'usr_other' }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_REVIEWER_MISMATCH');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, status: 'PENDING' }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_NOT_VERIFIED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, credentialType: 'OTHER' }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_TYPE_NOT_CLINICAL');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, revokedAt: new Date('2026-06-01T00:00:00Z') }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_REVOKED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, licenseNumber: ' ' }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_IDENTIFIERS_REQUIRED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, verifiedAt: null }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_NOT_VERIFIED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, verifiedById: null }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_VERIFIER_REQUIRED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, verifiedById: 'usr_1' }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_SELF_VERIFIED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, expiresAt: null }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_EXPIRY_REQUIRED');
  assert.equal(evaluateClinicalReviewerCredential({ ...base, expiresAt: new Date('2026-12-29T12:00:00Z') }, { userId: 'usr_1', now }).reason, 'CREDENTIAL_EXPIRED');
});

test('review workflow enforces reviewer, reason, evidence, credential and license gates', async () => {
  const fake = seedReviewFixture();
  const { db, stores } = fake;
  stores.users.set('usr_admin_no_cred', {
    id: 'usr_admin_no_cred',
    name: 'Admin Without Clinical Credential',
    email: 'admin-nocred@example.org',
    status: 'ACTIVE',
    platformRole: 'SUPER_ADMIN',
  });

  // Administrative platform role alone cannot approve clinical knowledge.
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_admin_no_cred', reason: 'valid reason' }),
    'REVIEWER_CREDENTIAL_REQUIRED',
  );
  // Administrative triage (submit/reject/expire) remains allowed without a
  // clinical credential.
  const adminSubmit = await reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'SUBMITTED', reviewerId: 'usr_admin_no_cred' });
  assert.equal(adminSubmit.reviewStatus, 'PENDING_REVIEW');
  assert.equal(adminSubmit.reviewer.credentialId, null);
  // Expired credential cannot approve.
  stores.users.set('usr_expired_cred', { id: 'usr_expired_cred', name: 'Expired Credential', email: 'expired@example.org', status: 'ACTIVE', platformRole: 'COMPLIANCE' });
  stores.reviewerCredentials.set('cred_expired', {
    id: 'cred_expired', userId: 'usr_expired_cred', credentialType: 'PHYSICIAN', status: 'VERIFIED',
    licenseNumber: 'LIC-EXP', issuingAuthority: 'Board', verifiedAt: new Date('2020-01-01T00:00:00Z'),
    verifiedById: 'usr_verifier', expiresAt: new Date('2021-01-01T00:00:00Z'), revokedAt: null,
  });
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_expired_cred', reason: 'valid reason' }),
    'REVIEWER_CREDENTIAL_REQUIRED',
  );

  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_admin', reason: 'ok reason' }),
    'APPROVED_EVIDENCE_REQUIRED',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_admin' }),
    'REVIEW_REASON_REQUIRED',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_missing', reason: 'valid reason' }),
    'REVIEWER_NOT_FOUND',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'int_ab', decision: 'APPROVED', reviewerId: 'usr_inactive', reason: 'valid reason' }),
    'REVIEWER_INACTIVE',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'DrugInteraction', entityId: 'missing', decision: 'APPROVED', reviewerId: 'usr_admin', reason: 'valid reason' }),
    'ENTITY_NOT_FOUND',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'UnknownModel', entityId: 'x', decision: 'APPROVED', reviewerId: 'usr_admin', reason: 'valid reason' }),
    'UNSUPPORTED_ENTITY_TYPE',
  );

  // Evidence without exact source version, and blocked-license evidence, cannot be approved.
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'ClinicalEvidenceRecord', entityId: 'ev_no_version', decision: 'APPROVED', reviewerId: 'usr_admin', reason: 'valid reason' }),
    'EVIDENCE_SOURCE_VERSION_REQUIRED',
  );
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'ClinicalEvidenceRecord', entityId: 'ev_blocked', decision: 'APPROVED', reviewerId: 'usr_admin', reason: 'valid reason' }),
    'EVIDENCE_LICENSE_NOT_OPERATIONAL',
  );

  // Approve valid evidence with reason.
  const evidenceApproval = await reviewKnowledgeEntity(db, {
    entityType: 'ClinicalEvidenceRecord',
    entityId: 'ev_ok',
    decision: 'APPROVED',
    reviewerId: 'usr_admin',
    reason: 'Verified against source version 2026-01',
    comment: 'Licence allows operational use',
  });
  assert.equal(evidenceApproval.reviewStatus, 'APPROVED');
  assert.ok(evidenceApproval.reviewedAt);
  assert.equal(evidenceApproval.reviewer.credentialId, 'cred_admin');
  assert.equal(evidenceApproval.reviewer.credentialType, 'PHARMACIST');
  const firstApprovalHistory = stores.reviewHistory.find((row) => row.decision === 'APPROVED' && row.entityId === 'ev_ok');
  assert.ok(firstApprovalHistory?.entryHash);
  assert.equal(firstApprovalHistory?.previousHash, null);
  assert.equal(firstApprovalHistory?.reviewerCredentialId, 'cred_admin');
  assert.equal(firstApprovalHistory?.reason, 'Verified against source version 2026-01');

  // Now the interaction can be approved; evidence links remain intact.
  const interactionApproval = await reviewKnowledgeEntity(db, {
    entityType: 'DrugInteraction',
    entityId: 'int_ab',
    decision: 'APPROVED',
    reviewerId: 'usr_admin',
    reason: 'Evidence supports bleeding-risk warning',
  });
  assert.equal(interactionApproval.reviewStatus, 'APPROVED');
  assert.equal(stores.interactionEvidence.length, 1);
  assert.equal(stores.evidenceLinks.length, 1);

  const chain = await verifyEntityReviewChain(db, 'DrugInteraction', 'int_ab');
  assert.equal(chain.verification.valid, true);
  assert.equal(chain.entries.length, 2);
  assert.equal(chain.entries[0].reviewer.id, 'usr_admin_no_cred');
  assert.equal(chain.entries[0].reviewerCredentialId, null);
  assert.equal(chain.entries[1].reviewerCredentialId, 'cred_admin');
  assert.equal(chain.verification.checked, 2);

  // ActiveIngredient is approved via the generic clinicalEvidenceLink with SUPPORTS.
  const ingredientApproval = await reviewKnowledgeEntity(db, {
    entityType: 'ActiveIngredient',
    entityId: 'ing_a',
    decision: 'APPROVED',
    reviewerId: 'usr_admin',
    reason: 'Approved ingredient name with supporting evidence',
  });
  assert.equal(ingredientApproval.reviewStatus, 'APPROVED');

  // Rejection requires a reason and keeps history append-only.
  await expectReviewError(
    reviewKnowledgeEntity(db, { entityType: 'ActiveIngredient', entityId: 'ing_b', decision: 'REJECTED', reviewerId: 'usr_admin', reason: ' ' }),
    'REVIEW_REASON_REQUIRED',
  );
  const rejection = await reviewKnowledgeEntity(db, {
    entityType: 'ActiveIngredient',
    entityId: 'ing_b',
    decision: 'REJECTED',
    reviewerId: 'usr_admin',
    reason: 'No supporting evidence attached',
  });
  assert.equal(rejection.reviewStatus, 'REJECTED');
  assert.equal((await getReviewHistory(db, 'ActiveIngredient', 'ing_b')).length, 1);

  // Submit does not require a reason and sets PENDING_REVIEW with reviewedAt null.
  await reviewKnowledgeEntity(db, { entityType: 'ActiveIngredient', entityId: 'ing_b', decision: 'SUBMITTED', reviewerId: 'usr_admin' });
  assert.equal(stores.ingredients.get('ing_b').reviewStatus, 'PENDING_REVIEW');
  assert.equal(stores.ingredients.get('ing_b').reviewedAt, null);
  const chainAfterSubmit = await verifyEntityReviewChain(db, 'ActiveIngredient', 'ing_b');
  assert.equal(chainAfterSubmit.entries.length, 2);
  assert.equal(chainAfterSubmit.verification.valid, true);

  // Tampering with stored history is detected.
  stores.reviewHistory[stores.reviewHistory.length - 1].reason = 'tampered';
  const tampered = await verifyEntityReviewChain(db, 'ActiveIngredient', 'ing_b');
  assert.equal(tampered.verification.valid, false);
  assert.equal(tampered.verification.reason, 'ENTRY_HASH_MISMATCH');

  // Provenance exposes exact source version, licence decision and chain state.
  const provenance = await getKnowledgeProvenance(db, 'DrugInteraction', 'int_ab');
  assert.equal(provenance.evidence.length, 1);
  assert.equal(provenance.evidence[0].sourceVersion, '2026-01');
  assert.equal(provenance.evidence[0].operationalUseAllowed, true);
  assert.equal(provenance.evidence[0].operationallyUsable, true);
  assert.equal(provenance.chain.valid, true);
  assert.equal(provenance.entity.reviewStatus, 'APPROVED');
});

// ---------------------------------------------------------------------------
// Approved medication knowledge loader
// ---------------------------------------------------------------------------

function seedKnowledgeFixture() {
  const fake = createFakeDb();
  const { stores } = fake;
  stores.licenses.set(ALLOWED_LICENSE.id, { ...ALLOWED_LICENSE });
  stores.licenses.set(BLOCKED_LICENSE.id, { ...BLOCKED_LICENSE });
  stores.sources.set('src_rxnorm', { id: 'src_rxnorm', key: 'rxnorm', name: 'RxNorm', publisher: 'NLM', licenseId: ALLOWED_LICENSE.id });
  stores.sourceVersions.set('sv_allowed', { id: 'sv_allowed', version: '2026-01', sourceId: 'src_rxnorm', licenseId: ALLOWED_LICENSE.id });
  stores.sourceVersions.set('sv_blocked', { id: 'sv_blocked', version: '2026-02', sourceId: 'src_rxnorm', licenseId: BLOCKED_LICENSE.id });
  const reviewedAt = new Date('2026-01-10T00:00:00Z');

  stores.ingredients.set('ing_warfarin', {
    id: 'ing_warfarin', canonicalName: 'Warfarin', normalizedName: 'warfarin', reviewStatus: 'APPROVED', reviewedAt,
    synonyms: [{ name: 'Warfarin sodium', normalizedName: 'warfarin sodium' }],
  });
  stores.ingredients.set('ing_aspirin', {
    id: 'ing_aspirin', canonicalName: 'Aspirin', normalizedName: 'aspirin', reviewStatus: 'APPROVED', reviewedAt, synonyms: [],
  });
  stores.ingredients.set('ing_unapproved', {
    id: 'ing_unapproved', canonicalName: 'Ibuprofen', normalizedName: 'ibuprofen', reviewStatus: 'IMPORTED', reviewedAt: null, synonyms: [],
  });
  stores.brands.set('brand_ok', { id: 'brand_ok', name: 'Coumadin', normalizedName: 'coumadin', reviewStatus: 'APPROVED', reviewedAt });
  stores.brands.set('brand_pending', { id: 'brand_pending', name: 'Aspirin Brand', normalizedName: 'aspirin brand', reviewStatus: 'PENDING_REVIEW', reviewedAt: null });
  stores.products.set('prod_ok', {
    id: 'prod_ok', canonicalName: 'Warfarin 5 mg tablet', normalizedName: 'warfarin 5 mg tablet',
    reviewStatus: 'APPROVED', reviewedAt, brandId: 'brand_ok',
    ingredientLinks: [{ ingredientId: 'ing_warfarin', ingredientIdRaw: 'ing_warfarin' }],
  });
  stores.products.set('prod_pending_brand', {
    id: 'prod_pending_brand', canonicalName: 'Aspirin 100 mg tablet', normalizedName: 'aspirin 100 mg tablet',
    reviewStatus: 'APPROVED', reviewedAt, brandId: 'brand_pending',
    ingredientLinks: [{ ingredientId: 'ing_aspirin' }],
  });

  stores.evidence.set('ev_ok', {
    id: 'ev_ok', title: 'Interaction evidence', type: 'GUIDELINE', reviewStatus: 'APPROVED', reviewedAt,
    sourceId: 'src_rxnorm', sourceVersionId: 'sv_allowed', licenseId: ALLOWED_LICENSE.id, url: 'https://example.org/ev_ok',
  });
  stores.evidence.set('ev_pending', {
    id: 'ev_pending', title: 'Pending evidence', type: 'GUIDELINE', reviewStatus: 'PENDING_REVIEW', reviewedAt: null,
    sourceId: 'src_rxnorm', sourceVersionId: 'sv_allowed', licenseId: ALLOWED_LICENSE.id,
  });
  stores.evidence.set('ev_blocked', {
    id: 'ev_blocked', title: 'Blocked-license evidence', type: 'GUIDELINE', reviewStatus: 'APPROVED', reviewedAt,
    sourceId: 'src_rxnorm', sourceVersionId: 'sv_blocked', licenseId: BLOCKED_LICENSE.id,
  });

  stores.interactions.set('int_approved', {
    id: 'int_approved', ingredientAId: 'ing_warfarin', ingredientBId: 'ing_aspirin', severity: 'MAJOR',
    description: 'Bleeding risk is increased.', management: 'Avoid unless clearly indicated.',
    reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.interactionEvidence.push({ interactionId: 'int_approved', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  // Approved row whose evidence was later demoted or lacks approval must be excluded.
  stores.interactions.set('int_pending_evidence', {
    id: 'int_pending_evidence', ingredientAId: 'ing_warfarin', ingredientBId: 'ing_unapproved', severity: 'MODERATE',
    description: 'Unapproved ingredient pair', management: 'Review', reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.interactionEvidence.push({ interactionId: 'int_pending_evidence', evidenceId: 'ev_pending', relation: 'SUPPORTS' });
  stores.interactions.set('int_unapproved', {
    id: 'int_unapproved', ingredientAId: 'ing_warfarin', ingredientBId: 'ing_aspirin', severity: 'MINOR',
    description: 'Pending rule', management: 'Review', reviewStatus: 'PENDING_REVIEW', reviewedAt: null,
  });

  stores.safetyRules.set('rule_approved', {
    id: 'rule_approved', ingredientId: 'ing_warfarin', productId: null, ruleType: 'AGE_RESTRICTION',
    title: 'Age review rule', description: 'Review in older adults', recommendation: 'Review clinically',
    applicability: { minAgeInclusive: 18, severity: 'high' }, reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.safetyRuleEvidence.push({ ruleId: 'rule_approved', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  stores.safetyRules.set('rule_blocked', {
    id: 'rule_blocked', ingredientId: 'ing_warfarin', productId: null, ruleType: 'PRECAUTION',
    title: 'Blocked evidence rule', description: 'Should be excluded', recommendation: 'Review',
    applicability: { severity: 'moderate' }, reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.safetyRuleEvidence.push({ ruleId: 'rule_blocked', evidenceId: 'ev_blocked', relation: 'SUPPORTS' });
  stores.safetyRules.set('rule_pending', {
    id: 'rule_pending', ingredientId: 'ing_warfarin', productId: null, ruleType: 'PRECAUTION',
    title: 'Pending rule', description: 'Not approved', recommendation: null,
    applicability: null, reviewStatus: 'IMPORTED', reviewedAt: null,
  });

  return fake;
}

test('approved knowledge loader only accepts approved, evidence- and license-gated rules', async () => {
  const fake = seedKnowledgeFixture();
  const knowledge = await loadApprovedMedicationKnowledge(fake.db);

  assert.equal(knowledge.loaded, true);
  assert.equal(knowledge.approvedIngredientCount, 2);
  assert.equal(knowledge.approvedProductCount, 2);
  assert.equal(knowledge.approvedBrandCount, 1);
  assert.equal(knowledge.approvedEvidenceCount, 1);
  assert.equal(knowledge.approvedInteractionCount, 1);
  assert.equal(knowledge.approvedSafetyRuleCount, 1);
  assert.equal(knowledge.pendingInteractionCandidateCount, 1);
  assert.equal(knowledge.pendingSafetyRuleCandidateCount, 1);
  assert.equal(knowledge.excludedInteractionCount, 1);
  assert.equal(knowledge.excludedSafetyRuleCount, 1);
  assert.deepEqual(knowledge.interactions[0].ingredientAIds, ['ing_warfarin']);
  assert.deepEqual(knowledge.interactions[0].ingredientBIds, ['ing_aspirin']);
  assert.equal(knowledge.interactions[0].evidence.length, 1);
  assert.equal(knowledge.interactions[0].evidence[0].sourceVersion, '2026-01');
  assert.ok(knowledge.interactions[0].evidence[0].reviewedAt);
  assert.equal(knowledge.safetyRules[0].id, 'rule_approved');

  assert.ok(knowledge.ingredientIdByAlias['warfarin']?.includes('ing_warfarin'));
  assert.equal(normalizeDrugName('Coumadin'), 'warfarin');
  assert.equal(knowledge.ingredientIdByAlias['coumadin'], undefined);
  assert.ok(knowledge.ingredientIdByAlias['aspirin']?.includes('ing_aspirin'));
  assert.equal(knowledge.ingredientIdByAlias['ibuprofen'], undefined);
  assert.equal(knowledge.ingredientIdByAlias['aspirin brand'], undefined);

  assert.ok(knowledge.warnings.some((warning) => /excluded/i.test(warning.en) || /استبعاد/.test(warning.ar)));
  assert.ok(knowledge.warnings.some((warning) => /await qualified human review/i.test(warning.en) || /بانتظار مراجعة/.test(warning.ar)));
});

test('approved knowledge loader fails closed when the database errors or is unavailable', async () => {
  const missing = await loadApprovedMedicationKnowledge({});
  assert.equal(missing.loaded, false);
  assert.equal(missing.loadStatus, 'unavailable');
  assert.equal(missing.loadError, 'KNOWLEDGE_MODELS_UNAVAILABLE');
  assert.equal(missing.interactions.length, 0);
  assert.equal(missing.safetyRules.length, 0);
  assert.ok(missing.warnings.length > 0);

  const failingDb = {
    activeIngredient: { findMany: async () => { throw Object.assign(new Error('db down'), { code: 'P1001' }); } },
    drugInteraction: { findMany: async () => [] },
    drugSafetyRule: { findMany: async () => [] },
  };
  const failed = await loadApprovedMedicationKnowledge(failingDb);
  assert.equal(failed.loaded, false);
  assert.equal(failed.loadStatus, 'error');
  assert.equal(failed.loadError, 'P1001');
  assert.equal(failed.interactions.length, 0);
  assert.equal(failed.safetyRules.length, 0);
  assert.ok(failed.warnings[0].en.includes('could not be loaded'));
});

test('approved knowledge loader excludes unknown or missing severities without coercion', async () => {
  const fake = seedKnowledgeFixture();
  const { stores } = fake;
  const reviewedAt = new Date('2026-01-10T00:00:00Z');

  stores.interactions.set('int_unknown_severity', {
    id: 'int_unknown_severity', ingredientAId: 'ing_warfarin', ingredientBId: 'ing_aspirin', severity: 'UNKNOWN',
    description: 'Unknown severity', management: 'Review', reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.interactionEvidence.push({ interactionId: 'int_unknown_severity', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  stores.safetyRules.set('rule_missing_severity', {
    id: 'rule_missing_severity', ingredientId: 'ing_warfarin', productId: null, ruleType: 'PRECAUTION',
    title: 'Missing severity', description: 'No severity', recommendation: 'Review',
    applicability: { minAgeInclusive: 18 }, reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.safetyRuleEvidence.push({ ruleId: 'rule_missing_severity', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  stores.safetyRules.set('rule_unknown_severity', {
    id: 'rule_unknown_severity', ingredientId: 'ing_warfarin', productId: null, ruleType: 'PRECAUTION',
    title: 'Unknown severity', description: 'Unknown severity', recommendation: 'Review',
    applicability: { severity: 'unknown' }, reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.safetyRuleEvidence.push({ ruleId: 'rule_unknown_severity', evidenceId: 'ev_ok', relation: 'SUPPORTS' });

  const knowledge = await loadApprovedMedicationKnowledge(fake.db);
  assert.equal(knowledge.loaded, true);
  assert.equal(knowledge.loadStatus, 'loaded');
  assert.equal(knowledge.approvedInteractionCount, 1);
  assert.equal(knowledge.approvedSafetyRuleCount, 1);
  assert.equal(knowledge.interactions.every((rule) => rule.id !== 'int_unknown_severity'), true);
  assert.equal(knowledge.safetyRules.every((rule) => rule.id !== 'rule_missing_severity' && rule.id !== 'rule_unknown_severity'), true);
  assert.equal(knowledge.excludedInteractionCount, 2);
  assert.equal(knowledge.excludedSafetyRuleCount, 3);

  const report = buildMedicationSafety(safetyInput(knowledge));
  assert.equal(report.checks.some((check) => check.knowledge?.id === 'int_unknown_severity'), false);
  assert.equal(report.checks.some((check) => check.knowledge?.id === 'rule_missing_severity'), false);

  // Engine also refuses unknown severity even if knowledge is constructed by hand.
  const handBuilt = {
    ...knowledge,
    interactions: [
      { ...knowledge.interactions[0], id: 'bad-int', severity: undefined as any, sourceSeverity: 'UNKNOWN' },
    ],
    safetyRules: [
      { ...knowledge.safetyRules[0], id: 'bad-rule', applicability: { ...knowledge.safetyRules[0].applicability, severity: undefined as any } },
    ],
  };
  const hardened = buildMedicationSafety(safetyInput(handBuilt));
  assert.equal(hardened.interactionMatches, 0);
  assert.equal(hardened.safetyRuleMatches, 0);
  assert.equal(hardened.checks.some((check) => check.knowledge?.id === 'bad-int' || check.knowledge?.id === 'bad-rule'), false);
});

test('product aliases preserve brand/strength and ambiguous aliases are never used for matching', async () => {
  assert.equal(normalizeProductAlias('Concor 5 mg tablet'), '5mg concor');
  assert.equal(normalizeProductAlias('Film-coated Warfarin 5mg tablets'), '5mg warfarin');
  assert.deepEqual(productStrengthTokens('Coumadin 5 mg'), ['5mg']);
  assert.notEqual(normalizeProductAlias('Concor 5 mg'), normalizeDrugName('Concor 5 mg'));

  const fake = seedKnowledgeFixture();
  const { stores } = fake;
  const reviewedAt = new Date('2026-01-10T00:00:00Z');
  // Second approved product sharing the same canonical alias but a different id.
  stores.products.set('prod_dup_alias', {
    id: 'prod_dup_alias', canonicalName: 'Warfarin 5 mg tablet', normalizedName: 'warfarin 5 mg tablet',
    reviewStatus: 'APPROVED', reviewedAt, brandId: null,
    ingredientLinks: [{ ingredientId: 'ing_warfarin' }],
  });
  stores.safetyRules.set('rule_product_only', {
    id: 'rule_product_only', ingredientId: null, productId: 'prod_ok', ruleType: 'PRECAUTION',
    title: 'Product-specific rule', description: 'Only for prod_ok', recommendation: 'Review',
    applicability: { severity: 'high' }, reviewStatus: 'APPROVED', reviewedAt,
  });
  stores.safetyRuleEvidence.push({ ruleId: 'rule_product_only', evidenceId: 'ev_ok', relation: 'SUPPORTS' });

  const knowledge = await loadApprovedMedicationKnowledge(fake.db);
  assert.equal(knowledge.productIdByAlias['5mg warfarin'], undefined);
  assert.deepEqual(knowledge.productIdByAlias['5mg coumadin'], ['prod_ok']);
  assert.equal(knowledge.ambiguousProductAliasCount, 1);
  assert.ok(knowledge.warnings.some((warning) => /product alias/i.test(warning.en)));

  const ambiguousMed = buildMedicationSafety({
    ...safetyInput(knowledge),
    medications: [{ id: 'med_warfarin', name: 'Warfarin 5 mg', isActive: true }],
  });
  assert.equal(ambiguousMed.checks.some((check) => check.knowledge?.id === 'rule_product_only'), false);

  const brandMed = buildMedicationSafety({
    ...safetyInput(knowledge),
    medications: [{ id: 'med_coumadin', name: 'Coumadin 5 mg', isActive: true }],
  });
  assert.equal(brandMed.checks.some((check) => check.knowledge?.id === 'rule_product_only'), true);
});

test('lab numeric parsing accepts documented formats and rejects ambiguous values', () => {
  assert.equal(parseNumericLabValue('1.5'), 1.5);
  assert.equal(parseNumericLabValue('1,5'), 1.5);
  assert.equal(parseNumericLabValue('1,000'), 1000);
  assert.equal(parseNumericLabValue('1,234,567'), 1234567);
  assert.equal(parseNumericLabValue('1.234.567'), 1234567);
  assert.equal(parseNumericLabValue('1.000,5'), 1000.5);
  assert.equal(parseNumericLabValue('1,000.5'), 1000.5);
  assert.equal(parseNumericLabValue('٠٫٥'), 0.5);
  assert.equal(parseNumericLabValue('١٬٢٣٤٫٥'), 1234.5);
  assert.equal(parseNumericLabValue('<0.5 mmol/L'), 0.5);
  assert.equal(parseNumericLabValue('>= 12'), 12);
  assert.equal(parseNumericLabValue('+5'), 5);
  assert.equal(parseNumericLabValue('-2.5'), -2.5);
  assert.equal(parseNumericLabValue('12 mg/dL'), 12);
  assert.equal(parseNumericLabValue('1.000'), 1);

  for (const ambiguous of ['5 - 10', '5 to 10', '5/10', '1,23,456', '1.2.3', '12abc34', '1,', '', null, undefined, 'abc']) {
    assert.equal(parseNumericLabValue(ambiguous as any), null, `expected null for ${String(ambiguous)}`);
  }
});

test('reference range parsing supports documented ranges and comparators without guessing', () => {
  assert.deepEqual(parseReferenceRange('70-100 mg/dL'), { low: 70, high: 100 });
  assert.deepEqual(parseReferenceRange('70 – 100'), { low: 70, high: 100 });
  assert.deepEqual(parseReferenceRange('٧٠ إلى ١٠٠'), { low: 70, high: 100 });
  assert.deepEqual(parseReferenceRange('< 5.6'), { high: 5.6 });
  assert.deepEqual(parseReferenceRange('<=5.6 mmol/L'), { high: 5.6 });
  assert.deepEqual(parseReferenceRange('≥ 40'), { low: 40 });
  assert.deepEqual(parseReferenceRange('greater than 40'), { low: 40 });
  assert.equal(parseReferenceRange('100-70'), null);
  assert.equal(parseReferenceRange('not a range'), null);
  assert.equal(parseReferenceRange('5 - 10 - 15'), null);
  assert.equal(parseReferenceRange('70'), null);
  assert.equal(parseReferenceRange(null), null);
});

// ---------------------------------------------------------------------------
// Medication safety engine gating
// ---------------------------------------------------------------------------

function safetyInput(knowledge?: Awaited<ReturnType<typeof loadApprovedMedicationKnowledge>>) {
  return {
    patient: { id: 'pat_1', name: 'Test Patient', dateOfBirth: '1960-01-01', gender: 'male' },
    allergies: [],
    conditions: [],
    medications: [
      { id: 'med_warfarin', name: 'Warfarin 5 mg', isActive: true },
      { id: 'med_aspirin', name: 'Aspirin 100 mg', isActive: true },
    ],
    prescriptions: [],
    labs: [],
    knowledge,
  };
}

test('medication safety never runs unapproved rules and reports insufficient coverage', async () => {
  const withoutKnowledge = buildMedicationSafety(safetyInput());
  assert.equal(withoutKnowledge.interactionMatches, 0);
  assert.equal(withoutKnowledge.safetyRuleMatches, 0);
  assert.equal(withoutKnowledge.checks.filter((check) => check.type === 'INTERACTION').length, 0);
  assert.equal(withoutKnowledge.coverage.knowledgeLoaded, false);
  assert.equal(withoutKnowledge.coverage.comprehensive, false);
  assert.equal(withoutKnowledge.coverage.insufficientCoverage, true);
  assert.equal(withoutKnowledge.coverage.interactionRuleCount, 0);
  assert.ok(withoutKnowledge.coverage.warnings.length > 0);
  assert.equal(withoutKnowledge.coverage.disclaimer.en.includes('never modifies prescriptions'), true);

  const fake = seedKnowledgeFixture();
  const knowledge = await loadApprovedMedicationKnowledge(fake.db);
  const withKnowledge = buildMedicationSafety(safetyInput(knowledge));
  assert.equal(withKnowledge.interactionMatches, 1);
  assert.equal(withKnowledge.safetyRuleMatches, 1);
  assert.equal(withKnowledge.coverage.knowledgeLoaded, true);
  assert.equal(withKnowledge.coverage.interactionRuleCount, 1);
  assert.equal(withKnowledge.coverage.approvedSafetyRuleCount, 1);
  assert.equal(withKnowledge.coverage.approvedEvidenceCount, 1);
  assert.equal(withKnowledge.coverage.pendingCandidateCount, 2);
  assert.equal(withKnowledge.coverage.excludedUnapprovedRuleCount, 2);
  assert.equal(withKnowledge.coverage.comprehensive, false);
  assert.equal(withKnowledge.coverage.insufficientCoverage, true);

  const interactionCheck = withKnowledge.checks.find((check) => check.type === 'INTERACTION');
  assert.ok(interactionCheck);
  assert.equal(interactionCheck.severity, 'high');
  assert.equal(interactionCheck.knowledge?.reviewStatus, 'APPROVED');
  assert.ok(interactionCheck.knowledge?.reason);
  assert.equal(interactionCheck.knowledge?.evidence[0].sourceVersion, '2026-01');
  assert.ok(interactionCheck.knowledge?.evidence[0].reviewedAt);
  assert.equal(normalizeDrugName('Warfarin 5 mg'), 'warfarin');

  // Unapproved safety rule must never produce a check.
  assert.equal(withKnowledge.checks.some((check) => check.knowledge?.id === 'rule_pending'), false);

  const intelligence = buildClinicalIntelligence({
    patient: { id: 'pat_1', name: 'Test Patient', dateOfBirth: '1960-01-01', gender: 'male', bloodType: null },
    chart: {
      allergies: [],
      conditions: [],
      medications: [
        { id: 'med_warfarin', name: 'Warfarin 5 mg', isActive: true },
        { id: 'med_aspirin', name: 'Aspirin 100 mg', isActive: true },
      ],
      prescriptions: [],
      labs: [],
      encounters: [],
    },
    knowledge,
  });
  assert.equal(intelligence.medicationSafety.interactionMatches, 1);
  assert.equal(intelligence.alerts.some((alert) => alert.category === 'INTERACTION'), true);
});

// ---------------------------------------------------------------------------
// Calculators: validation, boundaries, conversion, versions
// ---------------------------------------------------------------------------

test('calculator registry exposes 22 versioned calculators with references and limits', () => {
  const calculators = listCalculators();
  assert.equal(calculators.length, 22);
  const ids = new Set(calculators.map((calculator) => calculator.id));
  assert.equal(ids.size, 22);
  for (const calculator of calculators) {
    assert.ok(calculator.id.length > 0);
    assert.equal(calculator.version, '1.0');
    assert.ok(calculator.formula.length > 0, `${calculator.id} formula`);
    assert.ok(calculator.references.length > 0, `${calculator.id} references`);
    assert.ok(calculator.limitations.length > 0, `${calculator.id} limitations`);
    assert.ok(calculator.fields.length > 0, `${calculator.id} fields`);
    assert.equal(typeof getCalculator(calculator.id)?.compute, 'function');
  }
});

test('all 22 calculators have executable seed test cases matching formulas', () => {
  const calculators = listCalculators();
  let totalCases = 0;
  let boundaryCases = 0;
  for (const calculator of calculators) {
    const plan = planCalculator(calculator);
    assert.ok(plan.testCases.length >= 2, `${calculator.id} seed test cases`);
    assert.ok(plan.specHash.length === 64);
    assert.equal(plan.category, plan.spec.registryCategory);
    totalCases += plan.testCases.length;
    boundaryCases += plan.testCases.filter((testCase) => testCase.isBoundaryCase).length;
  }
  assert.equal(totalCases, 44);
  assert.ok(boundaryCases >= 12, `expected at least 12 boundary/edge cases, got ${boundaryCases}`);
});

test('calculator validation rejects missing, invalid, non-numeric and out-of-range inputs', () => {
  const missing = validateCalculatorInputs('bmi', { weightKg: 70 });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.issues[0].field, 'heightCm');

  const nonNumeric = validateCalculatorInputs('bmi', { weightKg: 'abc', heightCm: 175 });
  assert.equal(nonNumeric.ok, false);

  const belowMin = validateCalculatorInputs('bmi', { weightKg: 0, heightCm: 175 });
  assert.equal(belowMin.ok, false);
  const aboveMax = validateCalculatorInputs('bmi', { weightKg: 600, heightCm: 175 });
  assert.equal(aboveMax.ok, false);

  const badSelect = validateCalculatorInputs('egfr-ckd-epi-2021', { creatinine: 1, creatinineUnit: 'mmol', age: 50, sex: 'male' });
  assert.equal(badSelect.ok, false);
  if (!badSelect.ok) assert.equal(badSelect.issues[0].field, 'creatinineUnit');

  const badBoolean = validateCalculatorInputs('qsofa', { respiratoryRate: 'maybe', alteredMentation: false, sbp: true });
  assert.equal(badBoolean.ok, false);

  const commaDecimal = validateCalculatorInputs('bmi', { weightKg: '70,5', heightCm: '175,0' });
  assert.equal(commaDecimal.ok, true);
  if (commaDecimal.ok) assert.equal(commaDecimal.values.weightKg, 70.5);

  assert.throws(() => computeCalculator('unknown-calc', {}), ClinicalCalculationError);
  assert.throws(
    () => computeCalculator('map', { sbp: 80, dbp: 90 }),
    (error: unknown) => error instanceof ClinicalCalculationError && error.field === 'sbp',
  );
});

test('calculator registry versions require explicit approval, publication and validity window', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  const approved = {
    reviewStatus: 'APPROVED',
    reviewedAt: new Date('2026-12-01T00:00:00Z'),
    publishedAt: new Date('2026-12-02T00:00:00Z'),
    effectiveAt: null,
    expiresAt: null,
  };
  assert.equal(calculatorRegistryVersionUsable(approved, now), true);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, reviewStatus: 'PENDING_REVIEW' }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, reviewStatus: 'IMPORTED' }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, reviewedAt: null }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, publishedAt: null }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, publishedAt: new Date('2027-01-01T00:00:00Z') }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, effectiveAt: new Date('2027-01-01T00:00:00Z') }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, expiresAt: new Date('2026-12-29T12:00:00Z') }, now), false);
  assert.equal(calculatorRegistryVersionUsable({ ...approved, reviewedAt: new Date('invalid') }, now), false);
  assert.equal(calculatorRegistryVersionUsable(null, now), false);
});

test('calculator conversions, boundaries and warnings behave predictably', () => {
  // eGFR unit conversion must produce the same value for equivalent inputs.
  const mgdl = computeCalculator('egfr-ckd-epi-2021', { creatinine: 1, creatinineUnit: 'mgdl', age: 50, sex: 'male' });
  const umol = computeCalculator('egfr-ckd-epi-2021', { creatinine: 88.4, creatinineUnit: 'umol', age: 50, sex: 'male' });
  assert.equal(mgdl.output.value, 91.7);
  assert.equal(umol.output.value, mgdl.output.value);

  // QTc heart-rate dependency and female sex field boundaries.
  assert.equal(computeCalculator('qtc-bazett', { qtMs: 400, heartRate: 60, sex: 'male' }).output.value, 400);
  assert.throws(() => computeCalculator('qtc-bazett', { qtMs: 400, heartRate: 10, sex: 'male' }), ClinicalCalculationError);

  // Friedewald must not report a number at/above the triglyceride limit.
  const highTg = computeCalculator('ldl-friedewald', { totalCholesterol: 220, hdl: 40, triglycerides: 400 });
  assert.equal(highTg.output.value, null);
  assert.ok((highTg.output.warnings?.length ?? 0) > 0);

  // Weight-based dose is a calculation aid with explicit max warnings, not an order.
  const exceeded = computeCalculator('weight-based-dose', {
    weightKg: 20, doseMgPerKg: 10, dosesPerDay: 3, maxSingleMg: 150,
  });
  assert.equal(exceeded.output.value, 200);
  assert.equal(exceeded.output.severity, 'high');
  assert.ok((exceeded.output.warnings?.length ?? 0) > 0);

  // Boundary values at field limits are accepted.
  const bmiLow = computeCalculator('bmi', { weightKg: 1, heightCm: 30 });
  assert.equal(bmiLow.output.value, 11.1);
  const bmiHigh = computeCalculator('bmi', { weightKg: 500, heightCm: 300 });
  assert.equal(bmiHigh.output.value, 55.6);

  // Result snapshots preserve calculator version for audit.
  assert.equal(bmiLow.version, '1.0');
  assert.equal(bmiLow.calculatorId, 'bmi');
  assert.ok(bmiLow.computedAt.length > 0);
});

test('combination products resolve all active ingredients for allergies, duplicates, interactions, cross-reactivity, and dose limits', async () => {
  assert.deepEqual(extractDrugIngredients('Amoxicillin/Clavulanate 625 mg tablet'), ['amoxicillin', 'clavulanic acid']);
  assert.deepEqual(extractDrugIngredients('Augmentin 1g'), ['amoxicillin', 'clavulanic acid']);
  assert.deepEqual(extractDrugIngredients('Trimethoprim + Sulfamethoxazole 160mg/800mg'), ['trimethoprim', 'sulfamethoxazole']);
  assert.deepEqual(extractDrugIngredients('Co-amoxiclav'), ['amoxicillin', 'clavulanic acid']);

  const fake = seedKnowledgeFixture();
  const { stores } = fake;
  const reviewedAt = new Date('2026-01-10T00:00:00Z');

  stores.ingredients.set('ing_amox', {
    id: 'ing_amox', canonicalName: 'Amoxicillin', normalizedName: 'amoxicillin', reviewStatus: 'APPROVED', reviewedAt, synonyms: [],
  });
  stores.ingredients.set('ing_clav', {
    id: 'ing_clav', canonicalName: 'Clavulanic Acid', normalizedName: 'clavulanic acid', reviewStatus: 'APPROVED', reviewedAt,
    synonyms: [{ name: 'Clavulanate', normalizedName: 'clavulanate' }],
  });
  stores.ingredients.set('ing_penicillin', {
    id: 'ing_penicillin', canonicalName: 'Penicillin V', normalizedName: 'penicillin', reviewStatus: 'APPROVED', reviewedAt, synonyms: [],
  });
  stores.products.set('prod_combo_warfarin_aspirin', {
    id: 'prod_combo_warfarin_aspirin',
    canonicalName: 'ComboTest 5 mg/100 mg tablet',
    normalizedName: 'combotest 5 mg 100 mg tablet',
    reviewStatus: 'APPROVED',
    reviewedAt,
    brandId: null,
    ingredientLinks: [{ ingredientId: 'ing_warfarin' }, { ingredientId: 'ing_aspirin' }],
  });

  // Allergy cross-reactivity rule (Penicillin -> Clavulanic Acid tested via approved model)
  stores.crossReactivities.set('cross_1', {
    id: 'cross_1',
    ingredientAId: 'ing_warfarin',
    ingredientBId: 'ing_amox',
    relationship: 'BETA_LACTAM_FAMILY_REVIEW',
    estimatedRisk: 'moderate',
    clinicalNotes: 'Cross-reactivity check test rule',
    reviewStatus: 'APPROVED',
    reviewedAt,
  });
  stores.crossReactivityEvidence.push({ crossReactivityId: 'cross_1', evidenceId: 'ev_ok', relation: 'SUPPORTS' });

  // Approved DoseGuideline + hepatic adjustment
  stores.doseGuidelines.set('dg_1', {
    id: 'dg_1',
    ingredientId: 'ing_amox',
    productId: null,
    patientGroup: 'ALL',
    minimumAge: null,
    maximumAge: null,
    ageUnit: 'YEARS',
    doseMinimum: 250,
    doseMaximum: 1000,
    doseUnit: { code: 'mg' },
    maximumDailyDose: 3000,
    maximumDailyUnit: { code: 'mg' },
    warnings: 'Max daily dose 3000 mg',
    applicability: { severity: 'moderate' },
    reviewStatus: 'APPROVED',
    reviewedAt,
  });
  stores.doseGuidelineEvidence.push({ guidelineId: 'dg_1', evidenceId: 'ev_ok', relation: 'SUPPORTS' });
  stores.doseAdjustments.push({
    id: 'adj_hepatic_1',
    guidelineId: 'dg_1',
    organ: 'HEPATIC',
    conditionCode: 'K74',
    description: 'Monitor liver enzymes and adjust interval in cirrhosis.',
    adjustment: { severity: 'high' },
    reviewStatus: 'APPROVED',
  });
  // Dose guideline without severity or with unapproved evidence must be excluded cleanly
  stores.doseGuidelines.set('dg_unrated', {
    id: 'dg_unrated',
    ingredientId: 'ing_amox',
    productId: null,
    patientGroup: 'ALL',
    doseMaximum: 10,
    doseUnit: { code: 'mg' },
    applicability: null,
    reviewStatus: 'APPROVED',
    reviewedAt,
  });
  stores.doseGuidelineEvidence.push({ guidelineId: 'dg_unrated', evidenceId: 'ev_ok', relation: 'SUPPORTS' });

  const knowledge = await loadApprovedMedicationKnowledge(fake.db);
  assert.equal(knowledge.approvedCrossReactivityCount, 1);
  assert.equal(knowledge.approvedDoseGuidelineCount, 1);

  const report = buildMedicationSafety({
    patient: { id: 'pat_combo', name: 'Combo Patient', dateOfBirth: '1980-01-01', gender: 'male' },
    allergies: [
      { id: 'all_1', substance: 'Clavulanic Acid', reaction: 'Rash' },
      { id: 'all_2', substance: 'Warfarin', reaction: 'Bleeding' },
    ],
    conditions: [{ id: 'cond_1', name: 'Liver cirrhosis', code: 'K74' }],
    medications: [
      { id: 'm1', name: 'Amoxicillin/Clavulanate 625 mg', isActive: true },
      { id: 'm2', name: 'Amoxicillin 2000 mg', dose: '2000 mg', frequency: 'twice daily', isActive: true },
    ],
    prescriptions: [],
    labs: [],
    knowledge,
  });

  assert.equal(report.checks.some((c) => c.type === 'ALLERGY' && c.detail.en.includes('clavulanic acid')), true);
  assert.equal(report.checks.some((c) => c.type === 'DUPLICATE' && c.key === 'duplicate:amoxicillin'), true);
  assert.equal(report.checks.some((c) => c.type === 'ALLERGY' && c.key.startsWith('cross-allergy:')), true);
  assert.equal(report.checks.some((c) => c.type === 'DOSE_LIMIT' && c.knowledge?.id === 'dg_1'), true);
  assert.equal(report.checks.some((c) => c.type === 'HEPATIC' && c.knowledge?.id === 'dg_1'), true);
  assert.equal(report.checks.some((c) => c.knowledge?.id === 'dg_unrated'), false);
});

test('lab intelligence applies approved LOINC catalog, unit conversions, critical vs abnormal separation, UNKNOWN status, and cross-org warnings', async () => {
  const unavail = await loadApprovedLabKnowledge({});
  assert.equal(unavail.loaded, false);

  const labDb = {
    laboratoryTest: {
      findMany: async () => [
        {
          id: 'lt_glu',
          code: 'GLU',
          canonicalName: 'Fasting Blood Glucose',
          normalizedName: 'fasting blood glucose',
          category: 'CHEMISTRY',
          loincCode: '1558-6',
          synonyms: [{ name: 'Glucose', normalizedName: 'glucose' }],
          units: [
            { isPreferred: true, unit: { code: 'mg/dL' } },
            { isPreferred: false, unit: { code: 'mmol/L' } },
          ],
          conversions: [
            {
              reviewStatus: 'APPROVED',
              fromUnit: { code: 'mmol/L' },
              toUnit: { code: 'mg/dL' },
              multiplier: 18.0182,
              offset: 0,
            },
          ],
          referenceRanges: [
            {
              id: 'rr_female',
              unit: { code: 'mg/dL' },
              organizationId: 'org_1',
              specimen: { code: 'SERUM' },
              method: null,
              sex: 'FEMALE',
              pregnancyTrimester: null,
              ageMinimum: 18,
              ageMaximum: 120,
              ageUnit: 'YEARS',
              lowerLimit: 70,
              upperLimit: 100,
              criticalLow: 45,
              criticalHigh: 400,
              sourceVersion: { source: { name: 'Lab Manual' }, license: ALLOWED_LICENSE },
              evidence: [],
              notes: null,
            },
          ],
        },
      ],
    },
  };

  const labKnowledge = await loadApprovedLabKnowledge(labDb);
  assert.equal(labKnowledge.loaded, true);
  assert.equal(labKnowledge.byAlias['glucose']?.loincCode, '1558-6');

  const intel = buildLabIntelligence(
    [
      {
        id: 'ord_1',
        orderedAt: '2026-12-01T10:00:00Z',
        organization: { name: 'Clinic A' },
        results: [{ id: 'r1', testName: 'Glucose', value: '5,0', unit: 'mmol/L', resultedAt: '2026-12-01T12:00:00Z' }],
      },
      {
        id: 'ord_2',
        orderedAt: '2026-12-10T10:00:00Z',
        organization: { name: 'Clinic B' },
        results: [
          { id: 'r2', testName: 'Fasting Blood Glucose', value: '450', unit: 'mg/dL', resultedAt: '2026-12-10T12:00:00Z' },
          { id: 'r3', testName: 'Unmapped Test', value: '12', unit: 'U/L', resultedAt: '2026-12-10T12:00:00Z' },
          { id: 'r4', testName: 'Malformed', value: '5 to 10', unit: 'U/L', resultedAt: '2026-12-10T12:00:00Z' },
        ],
      },
    ],
    {
      patient: { id: 'p1', dateOfBirth: '1990-01-01', gender: 'FEMALE' },
      labKnowledge,
      organizationId: 'org_1',
    },
  );

  const gluTrend = intel.trends.find((t) => t.loincCode === '1558-6');
  assert.ok(gluTrend);
  assert.equal(gluTrend.status, 'CRITICAL');
  assert.equal(gluTrend.mixedOrganizations, true);
  assert.equal(gluTrend.markedChange, true);
  assert.equal(gluTrend.points.length, 2);
  // 5.0 mmol/L converted to ~90.091 mg/dL using approved conversion
  assert.ok(Math.abs(gluTrend.points[0].value - 90.091) < 0.01);

  const unmapped = intel.trends.find((t) => t.testName === 'Unmapped Test');
  assert.equal(unmapped?.status, 'UNKNOWN');
  assert.equal(intel.unknown, 1);
  assert.equal(intel.uninterpretableResults?.length, 1);
});
