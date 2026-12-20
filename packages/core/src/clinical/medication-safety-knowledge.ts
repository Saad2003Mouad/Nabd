import type { ApprovedInteractionRule, ApprovedMedicationKnowledge, ApprovedSafetyRule, ApprovedSafetyRuleApplicability, ClinicalSeverity, ClinicalText, MedicationSafetyEvidence } from './types';
import { licenseAllowsOperationalUse, evidenceIsOperationallyApproved } from './knowledge-review';
import { normalizeDrugName } from './medication-safety';

type EvidenceRow = {
  id: string;
  title: string;
  type: string;
  reviewStatus: string;
  reviewedAt: Date | string | null;
  sourceVersionId?: string | null;
  sourceVersion?: { version?: string | null; license?: any | null } | null;
  license?: any | null;
  source?: { key?: string | null; name?: string | null; publisher?: string | null } | null;
  url?: string | null;
  doi?: string | null;
  pmid?: string | null;
};

function toDateIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function evidenceMeta(evidence: EvidenceRow, relation: string): MedicationSafetyEvidence {
  return {
    evidenceId: evidence.id,
    title: evidence.title,
    type: evidence.type,
    relation,
    sourceKey: evidence.source?.key ?? null,
    sourceName: evidence.source?.name ?? evidence.source?.publisher ?? null,
    sourceVersion: evidence.sourceVersion?.version ?? null,
    publisher: evidence.source?.publisher ?? null,
    reviewedAt: toDateIso(evidence.reviewedAt),
    approvalStatus: evidence.reviewStatus,
    url: evidence.url ?? null,
    doi: evidence.doi ?? null,
  };
}

function linkedSupportingEvidence(rows: any[] | undefined): MedicationSafetyEvidence[] {
  const supporting: MedicationSafetyEvidence[] = [];
  for (const row of rows ?? []) {
    if (row?.relation !== 'SUPPORTS') continue;
    const evidence = row.evidence as EvidenceRow | undefined;
    if (!evidence || !evidenceIsOperationallyApproved(evidence)) continue;
    supporting.push(evidenceMeta(evidence, row.relation));
  }
  return supporting;
}

function mapSourceSeverity(value: string | null | undefined): ClinicalSeverity {
  const normalized = String(value ?? '').toUpperCase();
  if (normalized === 'CONTRAINDICATED' || normalized === 'MAJOR') return 'high';
  if (normalized === 'MODERATE') return 'moderate';
  if (normalized === 'MINOR' || normalized === 'LOW') return 'low';
  return 'moderate';
}

function sameText(text: string): ClinicalText {
  return { ar: text, en: text };
}

function parseApplicability(value: unknown): ApprovedSafetyRuleApplicability | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const result: ApprovedSafetyRuleApplicability = {};
  if (Array.isArray(source.ingredientIds)) {
    const ids = source.ingredientIds.filter((item): item is string => typeof item === 'string' && item.length > 0);
    if (ids.length) result.ingredientIds = ids;
  }
  for (const key of ['maxEgfrExclusive', 'minEgfrInclusive', 'minAgeInclusive', 'maxAgeExclusive'] as const) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key] as number)) result[key] = source[key] as number;
  }
  if (Array.isArray(source.conditionNameIncludes)) {
    const names = source.conditionNameIncludes.filter((item): item is string => typeof item === 'string' && item.length > 0);
    if (names.length) result.conditionNameIncludes = names;
  }
  if (source.severity === 'high' || source.severity === 'moderate' || source.severity === 'low' || source.severity === 'info') {
    result.severity = source.severity;
  }
  return Object.keys(result).length ? result : null;
}

function emptyKnowledge(loaded: boolean, warnings: ClinicalText[] = []): ApprovedMedicationKnowledge {
  return {
    loaded,
    interactions: [],
    safetyRules: [],
    ingredientIdByAlias: {},
    ingredientNameById: {},
    approvedIngredientCount: 0,
    approvedProductCount: 0,
    approvedBrandCount: 0,
    approvedEvidenceCount: 0,
    approvedInteractionCount: 0,
    approvedSafetyRuleCount: 0,
    pendingInteractionCandidateCount: 0,
    pendingSafetyRuleCandidateCount: 0,
    excludedInteractionCount: 0,
    excludedSafetyRuleCount: 0,
    warnings,
  };
}

const EVIDENCE_INCLUDE = {
  source: true,
  sourceVersion: { include: { license: true } },
  license: true,
} as const;

export async function loadApprovedMedicationKnowledge(db: any): Promise<ApprovedMedicationKnowledge> {
  try {
    if (!db?.activeIngredient?.findMany || !db?.drugInteraction?.findMany || !db?.drugSafetyRule?.findMany) {
      return emptyKnowledge(false, [{
        ar: 'لم يتم تحميل قاعدة المعرفة الدوائية المعتمدة؛ لم تُنفَّذ فحوصات التفاعلات.',
        en: 'The approved medication knowledge base was not loaded; interaction checks were not executed.',
      }]);
    }

    const [ingredients, products, interactionRows, safetyRuleRows, evidenceRows, pendingInteractions, pendingSafetyRules] = await Promise.all([
      db.activeIngredient.findMany({
        where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
        select: {
          id: true,
          canonicalName: true,
          normalizedName: true,
          synonyms: { select: { name: true, normalizedName: true } },
        },
      }),
      db.drugProduct?.findMany
        ? db.drugProduct.findMany({
            where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
            select: {
              id: true,
              name: true,
              brand: { select: { id: true, name: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
              ingredients: {
                select: {
                  ingredientId: true,
                  ingredient: { select: { id: true, reviewStatus: true, reviewedAt: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      db.drugInteraction.findMany({
        where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
        include: {
          ingredientA: { select: { id: true, canonicalName: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
          ingredientB: { select: { id: true, canonicalName: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
          evidence: { include: { evidence: { include: EVIDENCE_INCLUDE } } },
        },
      }),
      db.drugSafetyRule.findMany({
        where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
        include: {
          ingredient: { select: { id: true, canonicalName: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
          product: { select: { id: true, reviewStatus: true, reviewedAt: true } },
          evidence: { include: { evidence: { include: EVIDENCE_INCLUDE } } },
        },
      }),
      db.clinicalEvidenceRecord?.findMany
        ? db.clinicalEvidenceRecord.findMany({
            where: { reviewStatus: 'APPROVED', reviewedAt: { not: null }, sourceVersionId: { not: null } },
            select: {
              id: true,
              type: true,
              title: true,
              reviewStatus: true,
              reviewedAt: true,
              sourceVersionId: true,
              sourceVersion: { select: { version: true, license: true } },
              license: true,
              source: { select: { key: true, name: true, publisher: true } },
              url: true,
              doi: true,
              pmid: true,
            },
          })
        : Promise.resolve([]),
      db.drugInteraction?.count
        ? db.drugInteraction.count({ where: { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } } })
        : Promise.resolve(0),
      db.drugSafetyRule?.count
        ? db.drugSafetyRule.count({ where: { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } } })
        : Promise.resolve(0),
    ]);

    const knowledge = emptyKnowledge(true);
    knowledge.pendingInteractionCandidateCount = Number(pendingInteractions ?? 0);
    knowledge.pendingSafetyRuleCandidateCount = Number(pendingSafetyRules ?? 0);

    const approvedIngredientIds = new Set<string>();
    const approvedAliases = new Map<string, Set<string>>();
    const nameById = new Map<string, string>();
    for (const ingredient of ingredients ?? []) {
      if (!ingredient?.id) continue;
      approvedIngredientIds.add(ingredient.id);
      nameById.set(ingredient.id, ingredient.canonicalName ?? ingredient.id);
      const aliases = new Set<string>();
      for (const raw of [ingredient.canonicalName, ingredient.normalizedName]) {
        const normalized = normalizeDrugName(String(raw ?? ''));
        if (normalized) aliases.add(normalized);
      }
      for (const synonym of ingredient.synonyms ?? []) {
        for (const raw of [synonym.name, synonym.normalizedName]) {
          const normalized = normalizeDrugName(String(raw ?? ''));
          if (normalized) aliases.add(normalized);
        }
      }
      for (const alias of aliases) {
        const list = approvedAliases.get(alias) ?? new Set<string>();
        list.add(ingredient.id);
        approvedAliases.set(alias, list);
      }
    }
    knowledge.approvedIngredientCount = approvedIngredientIds.size;
    knowledge.ingredientNameById = Object.fromEntries(nameById);

    const approvedBrandIds = new Set<string>();
    let approvedProductCount = 0;
    for (const product of products ?? []) {
      const ingredientIds = new Set<string>();
      for (const link of product.ingredients ?? []) {
        const ingredient = link?.ingredient;
        if (!ingredient?.reviewStatus || ingredient.reviewStatus !== 'APPROVED' || !ingredient.reviewedAt) continue;
        if (approvedIngredientIds.has(link.ingredientId)) ingredientIds.add(link.ingredientId);
      }
      if (!ingredientIds.size) continue;
      approvedProductCount += 1;
      const aliases = new Set<string>();
      const productAlias = normalizeDrugName(String(product.name ?? ''));
      if (productAlias) aliases.add(productAlias);
      const brand = product.brand;
      if (brand && brand.reviewStatus === 'APPROVED' && brand.reviewedAt) {
        approvedBrandIds.add(brand.id);
        for (const raw of [brand.name, brand.normalizedName]) {
          const alias = normalizeDrugName(String(raw ?? ''));
          if (alias) aliases.add(alias);
        }
      }
      for (const alias of aliases) {
        const list = approvedAliases.get(alias) ?? new Set<string>();
        for (const id of ingredientIds) list.add(id);
        approvedAliases.set(alias, list);
      }
    }
    knowledge.approvedProductCount = approvedProductCount;
    knowledge.approvedBrandCount = approvedBrandIds.size;
    knowledge.ingredientIdByAlias = Object.fromEntries(
      [...approvedAliases.entries()].map(([alias, ids]) => [alias, [...ids].sort()]),
    );

    const evidenceCount = (evidenceRows ?? []).filter((row: any) =>
      evidenceIsOperationallyApproved({ ...row, sourceVersion: row.sourceVersion ?? { license: null } }),
    ).length;
    knowledge.approvedEvidenceCount = evidenceCount;

    for (const row of interactionRows ?? []) {
      const ingredientA = row?.ingredientA;
      const ingredientB = row?.ingredientB;
      const ingredientsApproved = Boolean(
        ingredientA
        && ingredientB
        && ingredientA.reviewStatus === 'APPROVED'
        && ingredientA.reviewedAt
        && ingredientB.reviewStatus === 'APPROVED'
        && ingredientB.reviewedAt
        && approvedIngredientIds.has(ingredientA.id)
        && approvedIngredientIds.has(ingredientB.id),
      );
      const supporting = linkedSupportingEvidence(row?.evidence);
      if (!ingredientsApproved || !supporting.length) {
        knowledge.excludedInteractionCount += 1;
        continue;
      }
      const sourceSeverity = String(row.severity ?? 'UNKNOWN');
      const severity = mapSourceSeverity(sourceSeverity);
      const descriptionParts = [row.description, row.clinicalEffects, row.mechanism, row.evidenceSummary]
        .map((value) => (typeof value === 'string' ? value.trim() : ''))
        .filter(Boolean);
      const detailText = [...new Set(descriptionParts)].join(' ') || `${ingredientA.canonicalName} + ${ingredientB.canonicalName}`;
      const managementText = typeof row.management === 'string' && row.management.trim()
        ? row.management.trim()
        : 'Review this interaction with the prescriber and clinical pharmacist before continuing.';
      const firstEvidence = supporting[0];
      const sourceTitle = [firstEvidence.publisher, firstEvidence.title].filter(Boolean).join(' — ') || 'Approved clinical evidence';
      const sourceUrl = supporting.find((item) => item.url)?.url ?? undefined;
      const rule: ApprovedInteractionRule = {
        id: row.id,
        ingredientAIds: [ingredientA.id],
        ingredientBIds: [ingredientB.id],
        ingredientANames: [ingredientA.canonicalName ?? ingredientA.id],
        ingredientBNames: [ingredientB.canonicalName ?? ingredientB.id],
        severity,
        sourceSeverity,
        title: sameText(`Approved interaction: ${ingredientA.canonicalName} + ${ingredientB.canonicalName}`),
        detail: sameText(detailText),
        recommendation: sameText(managementText),
        source: sameText(sourceTitle),
        sourceUrl,
        reviewedAt: toDateIso(row.reviewedAt) ?? new Date(0).toISOString(),
        evidence: supporting,
      };
      knowledge.interactions.push(rule);
    }

    for (const row of safetyRuleRows ?? []) {
      const ingredient = row?.ingredient;
      const product = row?.product;
      const ingredientApproved = !row.ingredientId
        || Boolean(ingredient && ingredient.reviewStatus === 'APPROVED' && ingredient.reviewedAt && approvedIngredientIds.has(ingredient.id));
      const productApproved = !row.productId
        || Boolean(product && product.reviewStatus === 'APPROVED' && product.reviewedAt);
      const supporting = linkedSupportingEvidence(row?.evidence);
      const applicability = parseApplicability(row.applicability);
      if (!ingredientApproved || !productApproved || !supporting.length || (!row.ingredientId && !applicability?.ingredientIds?.length)) {
        knowledge.excludedSafetyRuleCount += 1;
        continue;
      }
      const severity = applicability?.severity ?? (row.ruleType === 'CONTRAINDICATION' ? 'high' : 'moderate');
      const rule: ApprovedSafetyRule = {
        id: row.id,
        ingredientId: row.ingredientId ?? null,
        productId: row.productId ?? null,
        ruleType: String(row.ruleType ?? 'OTHER'),
        conditionCode: row.conditionCode ?? null,
        title: sameText(String(row.title ?? 'Approved safety rule')),
        detail: sameText(String(row.description ?? row.evidenceSummary ?? row.title ?? 'Approved safety rule')),
        recommendation: sameText(
          typeof row.recommendation === 'string' && row.recommendation.trim()
            ? row.recommendation.trim()
            : 'Review this safety rule with the prescriber and clinical pharmacist before continuing.',
        ),
        applicability: applicability ? { ...applicability, severity } : { severity },
        reviewedAt: toDateIso(row.reviewedAt) ?? new Date(0).toISOString(),
        evidence: supporting,
      };
      knowledge.safetyRules.push(rule);
    }

    knowledge.approvedInteractionCount = knowledge.interactions.length;
    knowledge.approvedSafetyRuleCount = knowledge.safetyRules.length;

    if (!knowledge.interactions.length) {
      knowledge.warnings.push({
        ar: 'لا توجد قواعد تفاعلات دوائية معتمدة في قاعدة المعرفة؛ لم يُنفَّذ فحص التفاعلات الدوائية.',
        en: 'No approved drug-interaction rules are loaded in the knowledge base; drug-interaction checking was not performed.',
      });
    }
    if (knowledge.excludedInteractionCount + knowledge.excludedSafetyRuleCount > 0) {
      knowledge.warnings.push({
        ar: `تم استبعاد ${knowledge.excludedInteractionCount + knowledge.excludedSafetyRuleCount} قاعدة غير معتمدة أو ناقصة الدليل/الترخيص ولم تُشغَّل.`,
        en: `${knowledge.excludedInteractionCount + knowledge.excludedSafetyRuleCount} unapproved or evidence/licence-incomplete rule(s) were excluded and not executed.`,
      });
    }
    if (knowledge.pendingInteractionCandidateCount + knowledge.pendingSafetyRuleCandidateCount > 0) {
      knowledge.warnings.push({
        ar: `توجد ${knowledge.pendingInteractionCandidateCount + knowledge.pendingSafetyRuleCandidateCount} قاعدة مرشحة بانتظار مراجعة بشرية مؤهلة ولم تُشغَّل.`,
        en: `${knowledge.pendingInteractionCandidateCount + knowledge.pendingSafetyRuleCandidateCount} candidate rule(s) await qualified human review and were not executed.`,
      });
    }
    return knowledge;
  } catch {
    return emptyKnowledge(false, [{
      ar: 'تعذر تحميل قاعدة المعرفة الدوائية المعتمدة؛ لم تُنفَّذ فحوصات التفاعلات.',
      en: 'The approved medication knowledge base could not be loaded; interaction checks were not executed.',
    }]);
  }
}
