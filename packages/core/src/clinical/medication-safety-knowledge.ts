import type {
  ApprovedCrossReactivityRule,
  ApprovedDoseAdjustment,
  ApprovedDoseGuideline,
  ApprovedInteractionRule,
  ApprovedMedicationKnowledge,
  ApprovedSafetyRule,
  ApprovedSafetyRuleApplicability,
  ClinicalSeverity,
  ClinicalText,
  MedicationKnowledgeLoadStatus,
  MedicationSafetyEvidence,
} from './types';
import { licenseAllowsOperationalUse, evidenceIsOperationallyApproved } from './knowledge-review';
import { normalizeDrugName, normalizeProductAlias, productStrengthTokens } from './medication-safety';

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

/**
 * Map an explicit source severity. Unknown or blank severities return `null`
 * and the rule is excluded from execution rather than silently downgraded to
 * "moderate".
 */
function mapSourceSeverity(value: string | null | undefined): ClinicalSeverity | null {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (normalized === 'CONTRAINDICATED' || normalized === 'MAJOR') return 'high';
  if (normalized === 'MODERATE') return 'moderate';
  if (normalized === 'MINOR' || normalized === 'LOW') return 'low';
  return null;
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

function emptyKnowledge(
  status: MedicationKnowledgeLoadStatus,
  warnings: ClinicalText[] = [],
  loadError: string | null = null,
): ApprovedMedicationKnowledge {
  return {
    loaded: status === 'loaded',
    loadStatus: status,
    loadError,
    interactions: [],
    safetyRules: [],
    crossReactivities: [],
    doseGuidelines: [],
    ingredientIdByAlias: {},
    ingredientNameById: {},
    productIdByAlias: {},
    productIngredientIdsByProductId: {},
    ambiguousProductAliasCount: 0,
    approvedIngredientCount: 0,
    approvedProductCount: 0,
    approvedBrandCount: 0,
    approvedEvidenceCount: 0,
    approvedInteractionCount: 0,
    approvedSafetyRuleCount: 0,
    approvedCrossReactivityCount: 0,
    approvedDoseGuidelineCount: 0,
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
      return emptyKnowledge('unavailable', [{
        ar: 'لم يتم تحميل قاعدة المعرفة الدوائية المعتمدة؛ لم تُنفَّذ فحوصات التفاعلات.',
        en: 'The approved medication knowledge base was not loaded; interaction checks were not executed.',
      }], 'KNOWLEDGE_MODELS_UNAVAILABLE');
    }

    // Run catalog, rules, and pending-count queries in bounded batches so we do
    // not saturate pooled connections on serverless Postgres runtimes.
    const [ingredients, products] = await Promise.all([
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
              canonicalName: true,
              normalizedName: true,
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
    ]);

    const [interactionRows, safetyRuleRows, crossReactivityRows, doseGuidelineRows] = await Promise.all([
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
      db.allergyCrossReactivity?.findMany
        ? db.allergyCrossReactivity.findMany({
            where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
            include: {
              ingredientA: { select: { id: true, canonicalName: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
              ingredientB: { select: { id: true, canonicalName: true, normalizedName: true, reviewStatus: true, reviewedAt: true } },
              evidence: { include: { evidence: { include: EVIDENCE_INCLUDE } } },
            },
          })
        : Promise.resolve([]),
      db.doseGuideline?.findMany
        ? db.doseGuideline.findMany({
            where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
            include: {
              ingredient: { select: { id: true, canonicalName: true, reviewStatus: true, reviewedAt: true } },
              product: { select: { id: true, reviewStatus: true, reviewedAt: true } },
              doseUnit: { select: { code: true } },
              maximumDailyUnit: { select: { code: true } },
              adjustments: { where: { reviewStatus: 'APPROVED' } },
              evidence: { include: { evidence: { include: EVIDENCE_INCLUDE } } },
            },
          })
        : Promise.resolve([]),
    ]);

    const [evidenceRows, pendingInteractions, pendingSafetyRules, pendingCrossReactivities, pendingDoseGuidelines] = await Promise.all([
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
      db.allergyCrossReactivity?.count
        ? db.allergyCrossReactivity.count({ where: { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } } })
        : Promise.resolve(0),
      db.doseGuideline?.count
        ? db.doseGuideline.count({ where: { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } } })
        : Promise.resolve(0),
    ]);

    const knowledge = emptyKnowledge('loaded');
    knowledge.pendingInteractionCandidateCount = Number(pendingInteractions ?? 0);
    knowledge.pendingSafetyRuleCandidateCount =
      Number(pendingSafetyRules ?? 0) + Number(pendingCrossReactivities ?? 0) + Number(pendingDoseGuidelines ?? 0);

    const approvedIngredientIds = new Set<string>();
    const ingredientAliasIds = new Map<string, Set<string>>();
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
        const list = ingredientAliasIds.get(alias) ?? new Set<string>();
        list.add(ingredient.id);
        ingredientAliasIds.set(alias, list);
      }
    }
    knowledge.approvedIngredientCount = approvedIngredientIds.size;
    knowledge.ingredientNameById = Object.fromEntries(nameById);

    // An alias shared by different ingredients is ambiguous and must never
    // trigger a rule for one of them silently.
    let ambiguousIngredientAliasCount = 0;
    const approvedAliases = new Map<string, Set<string>>();
    for (const [alias, ids] of ingredientAliasIds) {
      if (ids.size === 1) approvedAliases.set(alias, new Set(ids));
      else ambiguousIngredientAliasCount += 1;
    }

    const approvedBrandIds = new Set<string>();
    const approvedProductIds = new Set<string>();
    const productAliasIds = new Map<string, Set<string>>();
    const productIngredientIdsByProductId: Record<string, string[]> = {};
    const productIngredientAliasGroups = new Map<string, { ingredientSets: Map<string, Set<string>> }>();
    let approvedProductCount = 0;
    for (const product of products ?? []) {
      const ingredientIds = new Set<string>();
      for (const link of product.ingredients ?? []) {
        const ingredient = link?.ingredient;
        if (!ingredient?.reviewStatus || ingredient.reviewStatus !== 'APPROVED' || !ingredient.reviewedAt) continue;
        if (approvedIngredientIds.has(link.ingredientId)) ingredientIds.add(link.ingredientId);
      }
      if (!ingredientIds.size || !product.id) continue;
      approvedProductCount += 1;
      approvedProductIds.add(product.id);
      productIngredientIdsByProductId[product.id] = [...ingredientIds].sort();

      // Product-specific matching uses a product alias that preserves brand
      // and strength tokens. normalizeDrugName() maps brands to generic
      // ingredients and would conflate distinct products, so it is only used
      // for ingredient-level aliases below.
      const productKeys = new Set<string>();
      const ingredientAliasKeys = new Set<string>();
      const canonicalRaws = [product.canonicalName, product.normalizedName]
        .map((raw) => String(raw ?? ''))
        .filter((raw) => raw.trim().length > 0);
      const strengthTokens = [...new Set(canonicalRaws.flatMap((raw) => productStrengthTokens(raw)))];
      for (const raw of canonicalRaws) {
        const productKey = normalizeProductAlias(raw);
        if (productKey) productKeys.add(productKey);
        const ingredientKey = normalizeDrugName(raw);
        if (ingredientKey) ingredientAliasKeys.add(ingredientKey);
      }
      const brand = product.brand;
      if (brand && brand.reviewStatus === 'APPROVED' && brand.reviewedAt) {
        approvedBrandIds.add(brand.id);
        for (const raw of [brand.name, brand.normalizedName]) {
          const brandRaw = String(raw ?? '');
          if (!brandRaw.trim()) continue;
          const productKey = normalizeProductAlias(brandRaw);
          if (productKey) productKeys.add(productKey);
          // Brand + strength alias allows exact matching of "Brand 5 mg" even
          // when the canonical product name is generic ("Warfarin 5 mg").
          if (strengthTokens.length) {
            const keyed = normalizeProductAlias([brandRaw, ...strengthTokens].join(' '));
            if (keyed) productKeys.add(keyed);
          }
          const ingredientKey = normalizeDrugName(brandRaw);
          if (ingredientKey) ingredientAliasKeys.add(ingredientKey);
        }
      }
      for (const key of productKeys) {
        const ids = productAliasIds.get(key) ?? new Set<string>();
        ids.add(product.id);
        productAliasIds.set(key, ids);
      }
      const signature = [...ingredientIds].sort().join('|');
      for (const key of ingredientAliasKeys) {
        const group = productIngredientAliasGroups.get(key) ?? { ingredientSets: new Map<string, Set<string>>() };
        group.ingredientSets.set(signature, new Set(ingredientIds));
        productIngredientAliasGroups.set(key, group);
      }
    }

    const productIdByAlias: Record<string, string[]> = {};
    let ambiguousProductAliasCount = 0;
    for (const [alias, ids] of productAliasIds) {
      if (ids.size === 1) {
        productIdByAlias[alias] = [...ids];
      } else {
        // Same product alias resolves to more than one approved product:
        // exact product matching is impossible, so product-specific rules
        // must not guess.
        ambiguousProductAliasCount += 1;
      }
    }

    // Merge product/brand ingredient aliases into the ingredient alias map
    // only when every approved product sharing the alias resolves to the
    // same ingredient set.
    for (const [alias, group] of productIngredientAliasGroups) {
      const existing = approvedAliases.get(alias);
      if (group.ingredientSets.size !== 1) {
        if (existing) approvedAliases.delete(alias);
        ambiguousIngredientAliasCount += 1;
        continue;
      }
      const [ids] = [...group.ingredientSets.values()];
      if (existing) {
        const sameSet = existing.size === ids.size && [...ids].every((id) => existing.has(id));
        if (!sameSet) {
          approvedAliases.delete(alias);
          ambiguousIngredientAliasCount += 1;
        }
      } else {
        approvedAliases.set(alias, new Set(ids));
      }
    }
    knowledge.approvedProductCount = approvedProductCount;
    knowledge.approvedBrandCount = approvedBrandIds.size;
    knowledge.productIdByAlias = productIdByAlias;
    knowledge.productIngredientIdsByProductId = productIngredientIdsByProductId;
    knowledge.ambiguousProductAliasCount = ambiguousProductAliasCount;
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
      const sourceSeverity = String(row.severity ?? 'UNKNOWN');
      const severity = mapSourceSeverity(sourceSeverity);
      if (!ingredientsApproved || !supporting.length || !severity) {
        knowledge.excludedInteractionCount += 1;
        continue;
      }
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
        || Boolean(product && product.reviewStatus === 'APPROVED' && product.reviewedAt && approvedProductIds.has(product.id));
      const supporting = linkedSupportingEvidence(row?.evidence);
      const applicability = parseApplicability(row.applicability);
      // Severity must be explicit; unknown/unrated severity is never coerced
      // to "moderate" and the rule is excluded from execution.
      const severity = applicability?.severity ?? null;
      const applicabilityIngredientsApproved = (applicability?.ingredientIds ?? [])
        .every((ingredientId) => approvedIngredientIds.has(ingredientId));
      const hasTarget = Boolean(row.ingredientId || row.productId || applicability?.ingredientIds?.length);
      if (
        !ingredientApproved
        || !productApproved
        || !supporting.length
        || !hasTarget
        || !severity
        || !applicabilityIngredientsApproved
      ) {
        knowledge.excludedSafetyRuleCount += 1;
        continue;
      }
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
        applicability: { ...(applicability ?? {}), severity },
        reviewedAt: toDateIso(row.reviewedAt) ?? new Date(0).toISOString(),
        evidence: supporting,
      };
      knowledge.safetyRules.push(rule);
    }

    const crossReactivities: ApprovedCrossReactivityRule[] = [];
    for (const row of crossReactivityRows ?? []) {
      const ingredientA = row?.ingredientA;
      const ingredientB = row?.ingredientB;
      const okIngredients = Boolean(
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
      const riskText = String(row?.estimatedRisk ?? '').toLowerCase();
      const severity: ClinicalSeverity | null =
        riskText.includes('high') || riskText.includes('severe') || riskText.includes('contra')
          ? 'high'
          : riskText.includes('moderate') || riskText.includes('medium')
            ? 'moderate'
            : riskText.includes('low') || riskText.includes('minor')
              ? 'low'
              : null;
      if (!okIngredients || !supporting.length || !severity) {
        knowledge.excludedSafetyRuleCount += 1;
        continue;
      }
      crossReactivities.push({
        id: row.id,
        ingredientAId: ingredientA.id,
        ingredientBId: ingredientB.id,
        ingredientAName: ingredientA.canonicalName ?? ingredientA.id,
        ingredientBName: ingredientB.canonicalName ?? ingredientB.id,
        relationship: String(row.relationship ?? 'CROSS_REACTIVE'),
        estimatedRisk: row.estimatedRisk ?? null,
        severity,
        clinicalNotes: sameText(String(row.clinicalNotes ?? `Approved allergy cross-reactivity between ${ingredientA.canonicalName} and ${ingredientB.canonicalName}.`)),
        reviewedAt: toDateIso(row.reviewedAt) ?? new Date(0).toISOString(),
        evidence: supporting,
      });
    }
    knowledge.crossReactivities = crossReactivities;
    knowledge.approvedCrossReactivityCount = crossReactivities.length;

    const doseGuidelines: ApprovedDoseGuideline[] = [];
    const nowMs = Date.now();
    for (const row of doseGuidelineRows ?? []) {
      const ingredient = row?.ingredient;
      const product = row?.product;
      const ingredientOk = !row.ingredientId
        || Boolean(ingredient && ingredient.reviewStatus === 'APPROVED' && ingredient.reviewedAt && approvedIngredientIds.has(ingredient.id));
      const productOk = !row.productId
        || Boolean(product && product.reviewStatus === 'APPROVED' && product.reviewedAt && approvedProductIds.has(product.id));
      const effMs = row.effectiveAt ? new Date(row.effectiveAt).getTime() : null;
      const expMs = row.expiresAt ? new Date(row.expiresAt).getTime() : null;
      const windowOk = (effMs === null || effMs <= nowMs) && (expMs === null || expMs > nowMs);
      const supporting = linkedSupportingEvidence(row?.evidence);
      const appObj = row?.applicability && typeof row.applicability === 'object' ? (row.applicability as Record<string, unknown>) : {};
      const parsedSev = mapSourceSeverity(String(appObj.severity ?? ''));
      const explicitSev: ClinicalSeverity | null =
        parsedSev
        ?? (appObj.severity === 'high' || appObj.severity === 'moderate' || appObj.severity === 'low' || appObj.severity === 'info'
          ? (appObj.severity as ClinicalSeverity)
          : null);
      const rawAdjustments: ApprovedDoseAdjustment[] = [];
      for (const adj of row?.adjustments ?? []) {
        const adjJson = adj?.adjustment && typeof adj.adjustment === 'object' ? (adj.adjustment as Record<string, unknown>) : {};
        const adjSev =
          adjJson.severity === 'high' || adjJson.severity === 'moderate' || adjJson.severity === 'low' || adjJson.severity === 'info'
            ? (adjJson.severity as ClinicalSeverity)
            : mapSourceSeverity(String(adjJson.severity ?? ''));
        if (!adjSev) continue;
        rawAdjustments.push({
          id: adj.id,
          organ: String(adj.organ ?? 'OTHER'),
          conditionCode: adj.conditionCode ?? null,
          description: String(adj.description ?? 'Dose adjustment guideline'),
          severity: adjSev,
          maxEgfrExclusive: typeof adjJson.maxEgfrExclusive === 'number' ? adjJson.maxEgfrExclusive : null,
          minEgfrInclusive: typeof adjJson.minEgfrInclusive === 'number' ? adjJson.minEgfrInclusive : null,
          doseMultiplier: typeof adjJson.doseMultiplier === 'number' ? adjJson.doseMultiplier : null,
          maxDailyDose: typeof adjJson.maxDailyDose === 'number' ? adjJson.maxDailyDose : null,
          contraindicated: Boolean(adjJson.contraindicated),
        });
      }
      if (!ingredientOk || !productOk || !windowOk || (!row.ingredientId && !row.productId) || !supporting.length || (!explicitSev && !rawAdjustments.length)) {
        knowledge.excludedSafetyRuleCount += 1;
        continue;
      }
      doseGuidelines.push({
        id: row.id,
        ingredientId: row.ingredientId ?? null,
        productId: row.productId ?? null,
        patientGroup: String(row.patientGroup ?? 'ALL'),
        minimumAge: row.minimumAge !== null && row.minimumAge !== undefined ? Number(row.minimumAge) : null,
        maximumAge: row.maximumAge !== null && row.maximumAge !== undefined ? Number(row.maximumAge) : null,
        ageUnit: row.ageUnit ?? null,
        doseMinimum: row.doseMinimum !== null && row.doseMinimum !== undefined ? Number(row.doseMinimum) : null,
        doseMaximum: row.doseMaximum !== null && row.doseMaximum !== undefined ? Number(row.doseMaximum) : null,
        doseUnitCode: row.doseUnit?.code ?? null,
        maximumDailyDose: row.maximumDailyDose !== null && row.maximumDailyDose !== undefined ? Number(row.maximumDailyDose) : null,
        maximumDailyUnitCode: row.maximumDailyUnit?.code ?? null,
        warnings: row.warnings ?? null,
        severity: explicitSev ?? rawAdjustments[0].severity,
        adjustments: rawAdjustments,
        reviewedAt: toDateIso(row.reviewedAt) ?? new Date(0).toISOString(),
        evidence: supporting,
      });
    }
    knowledge.doseGuidelines = doseGuidelines;
    knowledge.approvedDoseGuidelineCount = doseGuidelines.length;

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
    if (ambiguousProductAliasCount > 0 || ambiguousIngredientAliasCount > 0) {
      knowledge.warnings.push({
        ar: `تم تجاهل ${ambiguousProductAliasCount} اسم منتج و${ambiguousIngredientAliasCount} اسم مادة فعالة بسبب الالتباس بين أكثر من سجل معتمد؛ لم تُستخدم في المطابقة.`,
        en: `${ambiguousProductAliasCount} product alias(es) and ${ambiguousIngredientAliasCount} ingredient alias(es) were ignored because they matched more than one approved record and cannot be matched deterministically.`,
      });
    }
    return knowledge;
  } catch (error) {
    console.error('[clinical] failed to load approved medication knowledge', error);
    const loadError = error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || 'LOAD_ERROR')
      : error instanceof Error
        ? error.name
        : 'LOAD_ERROR';
    return emptyKnowledge('error', [{
      ar: 'تعذر تحميل قاعدة المعرفة الدوائية المعتمدة؛ لم تُنفَّذ فحوصات التفاعلات.',
      en: 'The approved medication knowledge base could not be loaded; interaction checks were not executed.',
    }], loadError);
  }
}
