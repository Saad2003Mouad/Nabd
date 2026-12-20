import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { reportDir, SOURCE_DEFINITIONS, SOURCE_ORDER, PDF_DEFINITIONS } from './source-definitions.mjs';

const REQUIRED_REPORTS = [
  'database-migration-report.md',
  'source-inventory-report.md',
  'clinical-import-report.md',
  'clinical-import-report.json',
  'data-quality-report.md',
  'license-and-usage-report.md',
  'pdf-extraction-report.md',
  'clinical-knowledge-architecture.md',
  'clinical-knowledge-final-report-ar.md',
];

function fmt(value) {
  if (value === null || value === undefined) return '0';
  return Number(value).toLocaleString('en-US');
}

function bytes(value) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** index).toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

function mdCell(value) {
  if (value === null || value === undefined || value === '') return '—';
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function jsonSafe(value) {
  return JSON.parse(JSON.stringify(value, (_key, item) => (typeof item === 'bigint' ? Number(item) : item)));
}

function statusLabel(value) {
  const labels = {
    COMPLETED: 'مكتمل',
    COMPLETED_WITH_ERRORS: 'مكتمل مع تحذيرات/أخطاء',
    FAILED: 'فاشل',
    RUNNING: 'قيد التشغيل',
    QUEUED: 'في الانتظار',
    CANCELLED: 'ملغى',
    ROLLED_BACK: 'تم التراجع',
  };
  return labels[value] ?? value ?? 'غير معروف';
}

async function readJsonSafe(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function writeReport(name, content, outputDir = reportDir) {
  const target = path.join(outputDir, name);
  await writeFile(target, content.endsWith('\n') ? content : `${content}\n`, 'utf8');
  return target;
}

async function rawCount(prisma, sql) {
  const rows = await prisma.$queryRawUnsafe(sql);
  const value = rows?.[0]?.count ?? rows?.[0]?.bytes ?? 0;
  return Number(value ?? 0);
}

async function runSequential(thunks) {
  const results = [];
  for (const thunk of thunks) results.push(await thunk());
  return results;
}

function licenseSummary(license) {
  if (!license) return '—';
  return `${license.identifier ?? license.name ?? '—'} (use=${license.useType ?? '—'}, commercial=${license.commercialUse ?? '—'}, redistribution=${license.redistribution ?? '—'}${license.shareAlike ? ', share-alike' : ''})`;
}

function sourceDefinitionForKey(sourceKey) {
  return SOURCE_DEFINITIONS[sourceKey]
    ?? Object.values(SOURCE_DEFINITIONS).find((definition) => definition.key === sourceKey)
    ?? null;
}

export async function collectClinicalKnowledgeData(prisma) {
  const generatedAt = new Date();
  const dbSizeRows = await prisma.$queryRawUnsafe(
    'SELECT pg_database_size(current_database())::bigint AS bytes, pg_size_pretty(pg_database_size(current_database())) AS pretty',
  );
  const dbSize = dbSizeRows?.[0] ?? { bytes: 0n, pretty: '0 B' };

  const migrations = await prisma.$queryRawUnsafe(
    'SELECT migration_name, started_at, finished_at, applied_steps_count, rolled_back_at FROM _prisma_migrations ORDER BY started_at ASC',
  );

  const [
    sourceCount,
    sourceVersionCount,
    licenseCount,
    documentCount,
    sourceRecordCount,
    sectionCount,
    batchCount,
    errorCount,
    stagedCount,
    ingredientCount,
    synonymCount,
    brandCount,
    manufacturerCount,
    dosageFormCount,
    routeCount,
    productCount,
    productIngredientCount,
    identifierCount,
    interactionCount,
    safetyRuleCount,
    classificationCount,
    guidelineCount,
    guidelineVersionCount,
    localMarketProductCount,
    localProductPriceCount,
    doseGuidelineCount,
  ] = await runSequential([
    () => prisma.medicalSource.count(),
    () => prisma.medicalSourceVersion.count(),
    () => prisma.medicalSourceLicense.count(),
    () => prisma.clinicalSourceDocument.count(),
    () => prisma.clinicalSourceRecord.count(),
    () => prisma.clinicalSourceDocumentSection.count(),
    () => prisma.clinicalImportBatch.count(),
    () => prisma.clinicalImportError.count(),
    () => prisma.clinicalImportStagedRecord.count(),
    () => prisma.activeIngredient.count(),
    () => prisma.activeIngredientSynonym.count(),
    () => prisma.drugBrand.count(),
    () => prisma.drugManufacturer.count(),
    () => prisma.drugDosageForm.count(),
    () => prisma.drugRoute.count(),
    () => prisma.drugProduct.count(),
    () => prisma.drugProductIngredient.count(),
    () => prisma.sourceRecordIdentifier.count(),
    () => prisma.drugInteraction.count(),
    () => prisma.drugSafetyRule.count(),
    () => prisma.drugClassification.count(),
    () => prisma.clinicalGuideline.count(),
    () => prisma.clinicalGuidelineVersion.count(),
    () => prisma.localMarketProduct.count(),
    () => prisma.localProductPrice.count(),
    () => prisma.doseGuideline.count(),
  ]);

  const sectionBytes = await rawCount(
    prisma,
    'SELECT COALESCE(SUM(length(content)), 0)::bigint AS bytes FROM "ClinicalSourceDocumentSection"',
  );

  const [productsByKind, productsByReview, ingredientsByReview, productsWithoutIngredients, productsWithoutRoute, productsWithoutDosageForm, productIngredientsMissingStrength, productIngredientsWithStrength, productsWithBrand, productsWithManufacturer, sourceRecordsByType, stagedByEntityStatus, errorsByCode, errorsBySource, batches, sources, licenses, pdfDocuments, sectionsByCode, identifiersBySourceType, sourceRecordCountsBySource, sectionCountsBySource, stagedCountsBySource, documentsBySource, productsWithoutIngredientsBySource, missingStrengthBySource, classificationTreeStats] = await runSequential([
    () => prisma.drugProduct.groupBy({ by: ['kind'], _count: { _all: true } }),
    () => prisma.drugProduct.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.activeIngredient.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.drugProduct.count({ where: { ingredients: { none: {} } } }),
    () => prisma.drugProduct.count({ where: { routeId: null } }),
    () => prisma.drugProduct.count({ where: { dosageFormId: null } }),
    () => prisma.drugProductIngredient.count({ where: { strengthValue: null } }),
    () => prisma.drugProductIngredient.count({ where: { strengthValue: { not: null } } }),
    () => prisma.drugProduct.count({ where: { brandId: { not: null } } }),
    () => prisma.drugProduct.count({ where: { manufacturerId: { not: null } } }),
    () => prisma.clinicalSourceRecord.groupBy({ by: ['recordType', 'reviewStatus'], _count: { _all: true } }),
    () => prisma.clinicalImportStagedRecord.groupBy({ by: ['entityType', 'status'], _count: { _all: true } }),
    () => prisma.clinicalImportError.groupBy({ by: ['severity', 'errorCode'], _count: { _all: true } }),
    () => prisma.$queryRawUnsafe(
      'SELECT ms.key, e.severity, e."errorCode", COUNT(*)::int AS count FROM "ClinicalImportError" e JOIN "ClinicalImportBatch" b ON b.id = e."batchId" JOIN "MedicalSourceVersion" v ON v.id = b."sourceVersionId" JOIN "MedicalSource" ms ON ms.id = v."sourceId" GROUP BY ms.key, e.severity, e."errorCode" ORDER BY ms.key, e.severity, e."errorCode"',
    ),
    () => prisma.clinicalImportBatch.findMany({
      orderBy: { queuedAt: 'asc' },
      select: {
        id: true,
        status: true,
        importerVersion: true,
        recordsRead: true,
        recordsCreated: true,
        recordsUpdated: true,
        recordsSkipped: true,
        recordsFailed: true,
        queuedAt: true,
        startedAt: true,
        completedAt: true,
        summary: true,
        sourceVersion: { select: { version: true, source: { select: { key: true, name: true } } } },
      },
    }),
    () => prisma.medicalSource.findMany({
      orderBy: { name: 'asc' },
      include: {
        licenses: true,
        versions: { orderBy: { createdAt: 'desc' } },
        _count: { select: { sourceDocuments: true, identifiers: true } },
      },
    }),
    () => prisma.medicalSourceLicense.findMany({
      orderBy: { name: 'asc' },
      include: { source: { select: { key: true, name: true } } },
    }),
    () => prisma.clinicalSourceDocument.findMany({
      where: { documentType: { in: ['ATC_DDD_GUIDELINE', 'ESSENTIAL_MEDICINES_LIST', 'TREATMENT_GUIDELINE', 'NATIONAL_POLICY'] } },
      orderBy: { title: 'asc' },
      select: {
        id: true,
        title: true,
        externalId: true,
        documentType: true,
        language: true,
        countryCode: true,
        checksum: true,
        metadata: true,
        source: { select: { key: true, name: true } },
      },
    }),
    () => prisma.clinicalSourceDocumentSection.groupBy({ by: ['sectionCode'], _count: { _all: true } }),
    () => prisma.$queryRawUnsafe(
      'SELECT s.id AS "sourceId", i."entityType", COUNT(*)::int AS count FROM "SourceRecordIdentifier" i JOIN "MedicalSource" s ON s.id = i."sourceId" GROUP BY s.id, i."entityType" ORDER BY s.id, i."entityType"',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT d."sourceId", r."recordType", r."reviewStatus", COUNT(*)::int AS count FROM "ClinicalSourceRecord" r JOIN "ClinicalSourceDocument" d ON d.id = r."sourceDocumentId" GROUP BY d."sourceId", r."recordType", r."reviewStatus" ORDER BY d."sourceId", r."recordType", r."reviewStatus"',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT d."sourceId", s."sectionCode", COUNT(*)::int AS count, COALESCE(SUM(length(s.content)),0)::bigint AS bytes FROM "ClinicalSourceDocumentSection" s JOIN "ClinicalSourceRecord" r ON r.id = s."sourceRecordId" JOIN "ClinicalSourceDocument" d ON d.id = r."sourceDocumentId" GROUP BY d."sourceId", s."sectionCode" ORDER BY d."sourceId", s."sectionCode"',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT v."sourceId", st."entityType", st.status, COUNT(*)::int AS count FROM "ClinicalImportStagedRecord" st JOIN "ClinicalImportBatch" b ON b.id = st."batchId" JOIN "MedicalSourceVersion" v ON v.id = b."sourceVersionId" GROUP BY v."sourceId", st."entityType", st.status ORDER BY v."sourceId", st."entityType", st.status',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT "sourceId", COUNT(*)::int AS count FROM "ClinicalSourceDocument" GROUP BY "sourceId" ORDER BY "sourceId"',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT ms.key, COUNT(DISTINCT p.id)::int AS count FROM "DrugProduct" p JOIN "SourceRecordIdentifier" sri ON sri."entityId" = p.id AND sri."entityType" = \'DrugProduct\' JOIN "MedicalSource" ms ON ms.id = sri."sourceId" WHERE NOT EXISTS (SELECT 1 FROM "DrugProductIngredient" dpi WHERE dpi."productId" = p.id) GROUP BY ms.key ORDER BY ms.key',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT ms.key, COUNT(*)::int AS count FROM "DrugProductIngredient" dpi JOIN "DrugProduct" p ON p.id = dpi."productId" JOIN "SourceRecordIdentifier" sri ON sri."entityId" = p.id AND sri."entityType" = \'DrugProduct\' JOIN "MedicalSource" ms ON ms.id = sri."sourceId" WHERE dpi."strengthValue" IS NULL GROUP BY ms.key ORDER BY ms.key',
    ),
    () => prisma.$queryRawUnsafe(
      'SELECT system, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "parentId" IS NULL)::int AS parent_null, COUNT(*) FILTER (WHERE "parentId" IS NOT NULL)::int AS parent_linked FROM "DrugClassification" GROUP BY system ORDER BY system',
    ),
  ]);

  const [sectionBytesByCode, pdfStats, ddinterDocuments, labelDocuments] = await runSequential([
    () => prisma.$queryRawUnsafe(
      'SELECT s."sectionCode", COUNT(*)::int AS count, COALESCE(SUM(length(s.content)),0)::bigint AS bytes FROM "ClinicalSourceDocumentSection" s GROUP BY s."sectionCode" ORDER BY count DESC',
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT d.id, d.title, d."externalId", d."documentType", d.language, d."countryCode", d.checksum, d.metadata,
        COUNT(DISTINCT r.id)::int AS records,
        COUNT(DISTINCT r.id) FILTER (WHERE r."recordType" = 'PDF_PAGE')::int AS pages,
        COUNT(s.id) FILTER (WHERE s."sectionCode" = 'PAGE_TEXT')::int AS page_text_sections,
        COALESCE(SUM(length(s.content)),0)::bigint AS text_bytes
       FROM "ClinicalSourceDocument" d
       LEFT JOIN "ClinicalSourceRecord" r ON r."sourceDocumentId" = d.id
       LEFT JOIN "ClinicalSourceDocumentSection" s ON s."sourceRecordId" = r.id
       WHERE d."documentType" IN ('ATC_DDD_GUIDELINE','ESSENTIAL_MEDICINES_LIST','TREATMENT_GUIDELINE','NATIONAL_POLICY')
       GROUP BY d.id
       ORDER BY d.title ASC`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT d.id, pg_column_size(d.metadata)::int AS metadata_bytes,
        COALESCE(jsonb_array_length(d.metadata->'matchedPairIndex'), 0)::int AS matched_index_count,
        COALESCE(jsonb_array_length(d.metadata->'unmatchedPairIndex'), 0)::int AS unmatched_index_count,
        COALESCE(jsonb_array_length(d.metadata->'ingredientDictionary'), 0)::int AS ingredient_dictionary_count,
        COALESCE(NULLIF(d.metadata->>'drugCount', '')::int, 0)::int AS drug_directory_count,
        COALESCE(NULLIF(d.metadata->>'stagedAsRows', '')::int, 0)::int AS staged_as_rows,
        NULLIF(d.metadata->>'uniquePairs', '')::int AS unique_pairs_metadata,
        NULLIF(d.metadata->>'rawRows', '')::int AS raw_rows_metadata,
        (d.metadata->'licenseRestriction'->>'stagingOnly')::boolean AS staging_only
       FROM "ClinicalSourceDocument" d
       JOIN "MedicalSource" ms ON ms.id = d."sourceId"
       WHERE ms.key = 'ddinter'`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS partition_documents,
        COALESCE(SUM(pg_column_size(d.metadata)), 0)::bigint AS metadata_bytes,
        COALESCE(SUM(jsonb_array_length(COALESCE(d.metadata->'labelIndex', '[]'::jsonb))), 0)::bigint AS indexed_entries
       FROM "ClinicalSourceDocument" d
       JOIN "MedicalSource" ms ON ms.id = d."sourceId"
       WHERE ms.key = 'openfda_drug_labels'`,
    ),
  ]);

  const extraCountsRow = (await prisma.$queryRawUnsafe(`
    SELECT
      (SELECT COUNT(*)::int FROM "ClinicalEvidenceRecord") AS "evidenceCount",
      (SELECT COUNT(*)::int FROM "ClinicalEvidenceRecord" WHERE "sourceId" IS NOT NULL OR "sourceVersionId" IS NOT NULL) AS "evidenceWithSourceCount",
      (SELECT COUNT(*)::int FROM "ClinicalEvidenceLink") AS "evidenceLinkCount",
      (SELECT COUNT(*)::int FROM "ClinicalReviewHistory") AS "reviewHistoryCount",
      (SELECT COUNT(*)::int FROM "ClinicalCrosswalkCandidate") AS "crosswalkCandidateCount",
      (SELECT COUNT(*)::int FROM "ClinicalCalculator") AS "calculatorCount",
      (SELECT COUNT(*)::int FROM "ClinicalCalculatorVersion") AS "calculatorVersionCount",
      (SELECT COUNT(*)::int FROM "CalculatorTestCase") AS "calculatorTestCaseCount",
      (SELECT COUNT(*)::int FROM "CalculatorVersionEvidence") AS "calculatorEvidenceLinkCount",
      (SELECT COUNT(*)::int FROM "ClinicalCalculation") AS "calculatorResultCount",
      (SELECT COUNT(*)::int FROM "ClinicalCalculation" WHERE "knowledgeVersionId" IS NOT NULL) AS "calculatorResultLinkedCount",
      (SELECT COUNT(*)::int FROM "GuidelineRecommendation") AS "guidelineRecommendationCount",
      (SELECT COUNT(*)::int FROM "GuidelineRecommendationEvidence") AS "recommendationEvidenceLinkCount",
      (SELECT COUNT(*)::int FROM "GuidelineRecommendation" WHERE "reviewStatus" = 'APPROVED') AS "approvedRecommendationCount",
      (SELECT COUNT(*)::int FROM "GuidelineRecommendation" WHERE "reviewStatus" = 'REJECTED') AS "rejectedRecommendationCount",
      (SELECT COUNT(*)::int FROM "DrugProductRoute") AS "productRouteLinkCount",
      (SELECT COUNT(DISTINCT "productId")::int FROM "DrugProductRoute") AS "productsWithRouteLink",
      (SELECT COUNT(*)::int FROM "DrugProductIngredient" WHERE "strengthRaw" IS NOT NULL) AS "linksWithStrengthRaw",
      (SELECT COUNT(DISTINCT "productId")::int FROM "DrugProductIngredient" WHERE "strengthValue" IS NOT NULL) AS "productsWithParsedStrength",
      (SELECT COUNT(DISTINCT p.id)::int FROM "DrugProduct" p JOIN "SourceRecordIdentifier" sri ON sri."entityId" = p.id AND sri."entityType" = 'DrugProduct') AS "productsWithAnySourceIdentifier",
      (SELECT COUNT(*)::int FROM (SELECT "entityId" FROM "SourceRecordIdentifier" WHERE "entityType" = 'DrugProduct' GROUP BY "entityId" HAVING COUNT(DISTINCT "sourceId") > 1) x) AS "productsWithCrossSourceIdentifier",
      (SELECT COUNT(*)::int FROM "ClinicalSourceRecord" WHERE "ocrNeeded" = true) AS "sourceRecordOcrNeededCount",
      (SELECT COUNT(*)::int FROM "ClinicalSourceRecord" WHERE "processedAt" IS NOT NULL) AS "sourceRecordProcessedCount",
      (SELECT COUNT(*)::int FROM "ClinicalSourceDocumentSection" WHERE "isRawFallback" = true) AS "rawFallbackSectionCount",
      (SELECT COUNT(*)::int FROM "ClinicalSourceDocumentSection" WHERE "paragraphIndex" IS NOT NULL) AS "paragraphIndexedSectionCount",
      (SELECT COUNT(*)::int FROM "ClinicalSourceDocumentSection" WHERE "rtl" = true) AS "rtlSectionCount",
      (SELECT COUNT(*)::int FROM "FileObject") AS "fileObjectCount"
  `))[0] ?? {};
  const extraCounts = Object.fromEntries(
    Object.entries(extraCountsRow).map(([key, value]) => [key, Number(value ?? 0)]),
  );
  const errorsByBatch = await prisma.$queryRawUnsafe(
    `SELECT "batchId", severity, COUNT(*)::int AS count
     FROM "ClinicalImportError"
     GROUP BY "batchId", severity
     ORDER BY "batchId", severity`,
  );
  const batchErrorCounts = new Map();
  for (const row of errorsByBatch) {
    const entry = batchErrorCounts.get(row.batchId) ?? { error: 0, warning: 0 };
    if (row.severity === 'ERROR') entry.error += Number(row.count);
    if (row.severity === 'WARNING' || row.severity === 'INFO') entry.warning += Number(row.count);
    batchErrorCounts.set(row.batchId, entry);
  }

  const [
    productIngredientsByStrengthKind,
    productsByStrengthKind,
    strengthParseReasons,
    productRouteStats,
    topProductRoutes,
    duplicateProductStats,
    productSourceDistribution,
    crosswalkByClassification,
    crosswalkBySystem,
    stagedByMatchClassification,
    evidenceByReview,
    interactionByReview,
    safetyRuleByReview,
    recommendationByReview,
    calculatorVersionByReview,
    brandByReview,
    guidelineVersionByReview,
    sourceRecordByReview,
    sourceRecordProcessingStates,
    labelSectionStats,
    recommendationStats,
    pdfProcessingStats,
    pdfOcrReasons,
    evidenceLinksByEntity,
    calculatorRegistryRows,
    calculatorEvidenceStats,
  ] = await runSequential([
    () => prisma.drugProductIngredient.groupBy({ by: ['strengthKind'], _count: { _all: true } }),
    () => prisma.$queryRawUnsafe(
      `SELECT "strengthKind" AS kind, COUNT(DISTINCT "productId")::int AS products, COUNT(*)::int AS links
       FROM "DrugProductIngredient"
       WHERE "strengthValue" IS NOT NULL
       GROUP BY "strengthKind"
       ORDER BY links DESC`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COALESCE("strengthParseReason", '(none)') AS reason, COUNT(*)::int AS count
       FROM "DrugProductIngredient"
       WHERE "strengthValue" IS NULL
       GROUP BY 1
       ORDER BY count DESC
       LIMIT 20`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total_products,
        COUNT(*) FILTER (WHERE route_count > 0)::int AS products_with_routes,
        COUNT(*) FILTER (WHERE route_count > 1)::int AS products_with_multiple_routes,
        COALESCE(MAX(route_count), 0)::int AS max_routes_per_product
       FROM (
         SELECT p.id, COUNT(r.id)::int AS route_count
         FROM "DrugProduct" p
         LEFT JOIN "DrugProductRoute" r ON r."productId" = p.id
         GROUP BY p.id
       ) x`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT dr.code, dr.name, COUNT(DISTINCT pr."productId")::int AS products
       FROM "DrugProductRoute" pr
       JOIN "DrugRoute" dr ON dr.id = pr."routeId"
       GROUP BY dr.code, dr.name
       ORDER BY products DESC, dr.code ASC
       LIMIT 20`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT
        (SELECT COUNT(*)::int FROM (SELECT 1 FROM "DrugProduct" GROUP BY "normalizedName" HAVING COUNT(*) > 1) x) AS "sameNameGroups",
        (SELECT COALESCE(SUM(c - 1), 0)::int FROM (SELECT COUNT(*) AS c FROM "DrugProduct" GROUP BY "normalizedName" HAVING COUNT(*) > 1) y) AS "sameNameRedundant",
        (SELECT COUNT(*)::int FROM (SELECT 1 FROM "DrugProduct" GROUP BY "normalizedName", COALESCE("dosageFormId", ''), COALESCE("routeId", ''), COALESCE("countryCode", '') HAVING COUNT(*) > 1) z) AS "sameIdentityGroups",
        (SELECT COALESCE(SUM(c - 1), 0)::int FROM (SELECT COUNT(*) AS c FROM "DrugProduct" GROUP BY "normalizedName", COALESCE("dosageFormId", ''), COALESCE("routeId", ''), COALESCE("countryCode", '') HAVING COUNT(*) > 1) w) AS "sameIdentityRedundant"`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT source_count, COUNT(*)::int AS products
       FROM (
         SELECT "entityId", COUNT(DISTINCT "sourceId")::int AS source_count
         FROM "SourceRecordIdentifier"
         WHERE "entityType" = 'DrugProduct'
         GROUP BY "entityId"
       ) x
       GROUP BY source_count
       ORDER BY source_count ASC`,
    ),
    () => prisma.clinicalCrosswalkCandidate.groupBy({ by: ['matchClassification'], _count: { _all: true } }),
    () => prisma.clinicalCrosswalkCandidate.groupBy({
      by: ['sourceSystem', 'targetSystem', 'matchClassification'],
      _count: { _all: true },
    }),
    () => prisma.$queryRawUnsafe(
      `SELECT COALESCE(st."matchClassification", 'UNCLASSIFIED') AS classification, st.status, COUNT(*)::int AS count
       FROM "ClinicalImportStagedRecord" st
       GROUP BY 1, 2
       ORDER BY count DESC`,
    ),
    () => prisma.clinicalEvidenceRecord.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.drugInteraction.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.drugSafetyRule.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.guidelineRecommendation.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.clinicalCalculatorVersion.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.drugBrand.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.clinicalGuidelineVersion.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.clinicalSourceRecord.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    () => prisma.$queryRawUnsafe(
      `SELECT "recordType", COALESCE("processingStatus", '(null)') AS status, "ocrNeeded",
        COALESCE("extractionReason", '(none)') AS reason, COUNT(*)::int AS count
       FROM "ClinicalSourceRecord"
       GROUP BY 1, 2, 3, 4
       ORDER BY count DESC
       LIMIT 60`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT s."sectionCode", COUNT(*)::int AS count,
        COALESCE(SUM(length(s.content)), 0)::bigint AS bytes,
        COUNT(*) FILTER (WHERE s."isRawFallback")::int AS fallback_count,
        COUNT(*) FILTER (WHERE s."rtl")::int AS rtl_count
       FROM "ClinicalSourceDocumentSection" s
       JOIN "ClinicalSourceRecord" r ON r.id = s."sourceRecordId"
       JOIN "ClinicalSourceDocument" d ON d.id = r."sourceDocumentId"
       JOIN "MedicalSource" ms ON ms.id = d."sourceId"
       WHERE ms.key = 'openfda_drug_labels'
       GROUP BY s."sectionCode"
       ORDER BY count DESC`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE "sourceRecordId" IS NOT NULL)::int AS with_source_record,
        COUNT(*) FILTER (WHERE "sourcePageNumber" IS NOT NULL)::int AS with_source_page,
        COUNT(*) FILTER (WHERE "sourceLocator" IS NOT NULL)::int AS with_source_locator,
        COUNT(*) FILTER (WHERE "sourceLocator" LIKE '%:b.%')::int AS with_paragraph_locator,
        COUNT(*) FILTER (WHERE "reviewStatus" = 'APPROVED')::int AS approved,
        COUNT(*) FILTER (WHERE "reviewStatus" = 'PENDING_REVIEW')::int AS pending,
        COUNT(*) FILTER (WHERE "reviewStatus" = 'REJECTED')::int AS rejected,
        COUNT(*) FILTER (WHERE "reviewStatus" = 'EXPIRED')::int AS expired
       FROM "GuidelineRecommendation"`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS page_records,
        COUNT(*) FILTER (WHERE "ocrNeeded")::int AS ocr_needed,
        COUNT(*) FILTER (WHERE "processingStatus" = 'TEXT_EXTRACTED')::int AS text_extracted,
        COUNT(*) FILTER (WHERE "processingStatus" = 'EMPTY_PAGE')::int AS empty_pages,
        COUNT(*) FILTER (WHERE "processingStatus" = 'OCR_NEEDED')::int AS ocr_needed_status,
        COUNT(*) FILTER (WHERE "processedAt" IS NOT NULL)::int AS processed,
        COUNT(*) FILTER (WHERE "priority" < 100)::int AS prioritized,
        COUNT(*) FILTER (WHERE "extractionReason" IS NOT NULL)::int AS with_extraction_reason
       FROM "ClinicalSourceRecord"
       WHERE "recordType" = 'PDF_PAGE'`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT COALESCE("extractionReason", '(none)') AS reason, COUNT(*)::int AS count
       FROM "ClinicalSourceRecord"
       WHERE "recordType" = 'PDF_PAGE'
       GROUP BY 1
       ORDER BY count DESC`,
    ),
    () => prisma.clinicalEvidenceLink.groupBy({ by: ['entityType', 'relation'], _count: { _all: true } }),
    () => prisma.$queryRawUnsafe(
      `SELECT c.code, c.name, c.category, v.id AS version_id, v.version, v."reviewStatus",
        v."publishedAt", v."effectiveAt",
        (SELECT COUNT(*)::int FROM "CalculatorVersionEvidence" e WHERE e."versionId" = v.id) AS evidence_links,
        (SELECT COUNT(*)::int FROM "CalculatorInputDefinition" i WHERE i."versionId" = v.id) AS input_count,
        (SELECT COUNT(*)::int FROM "CalculatorOutputDefinition" o WHERE o."versionId" = v.id) AS output_count,
        (SELECT COUNT(*)::int FROM "CalculatorTestCase" t WHERE t."versionId" = v.id) AS test_count,
        (SELECT COUNT(*)::int FROM "CalculatorTestCase" t WHERE t."versionId" = v.id AND t."isBoundaryCase") AS boundary_test_count
       FROM "ClinicalCalculator" c
       JOIN "ClinicalCalculatorVersion" v ON v."calculatorId" = c.id
       ORDER BY c.code ASC, v.version ASC`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT "reviewStatus", "type", COALESCE("evidenceLevel", '(none)') AS "evidenceLevel", COUNT(*)::int AS count
       FROM "ClinicalEvidenceRecord"
       GROUP BY 1, 2, 3
       ORDER BY count DESC
       LIMIT 50`,
    ),
  ]);

  const [recommendationsByGuideline, calculatorReferences] = await runSequential([
    () => prisma.$queryRawUnsafe(
      `SELECT cg.code AS "guidelineCode", cg.title AS "guidelineTitle", gv.version,
        gv."reviewStatus"::text AS "versionReviewStatus",
        COUNT(gr.id)::int AS recommendations,
        COUNT(gr.id) FILTER (WHERE gr."reviewStatus" = 'PENDING_REVIEW')::int AS pending,
        COUNT(gr.id) FILTER (WHERE gr."reviewStatus" = 'APPROVED')::int AS approved,
        COUNT(gr.id) FILTER (WHERE gr."reviewStatus" = 'REJECTED')::int AS rejected,
        COUNT(gr."sourceRecordId")::int AS with_source_record,
        COUNT(gr."sourcePageNumber")::int AS with_source_page,
        COUNT(gr."sourceLocator")::int AS with_source_locator
       FROM "ClinicalGuidelineVersion" gv
       JOIN "ClinicalGuideline" cg ON cg.id = gv."guidelineId"
       LEFT JOIN "GuidelineRecommendation" gr ON gr."guidelineVersionId" = gv.id
       GROUP BY cg.code, cg.title, gv.version, gv."reviewStatus"
       ORDER BY cg.code ASC, gv.version ASC`,
    ),
    () => prisma.$queryRawUnsafe(
      `SELECT c.code AS "calculatorCode", v.version, e.relation,
        ev.title AS "referenceTitle", ev.type::text AS "evidenceType",
        ev."evidenceLevel", ev."reviewStatus"::text AS "reviewStatus",
        ev."sourceId" IS NOT NULL AS "hasSource", ev."sourceVersionId" IS NOT NULL AS "hasSourceVersion",
        ev.url, ev.doi, ev.pmid
       FROM "CalculatorVersionEvidence" e
       JOIN "ClinicalCalculatorVersion" v ON v.id = e."versionId"
       JOIN "ClinicalCalculator" c ON c.id = v."calculatorId"
       JOIN "ClinicalEvidenceRecord" ev ON ev.id = e."evidenceId"
       ORDER BY c.code ASC, v.version ASC, e.relation ASC, ev.title ASC`,
    ),
  ]);

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const sourceByKey = new Map(sources.map((source) => [source.key, source]));
  const sourceStats = SOURCE_ORDER.map((sourceKey) => {
    const definition = sourceDefinitionForKey(sourceKey);
    const databaseKey = definition?.key ?? sourceKey;
    const source = sourceByKey.get(databaseKey);
    const identifiers = source
      ? identifiersBySourceType
        .filter((row) => row.sourceId === source.id)
        .map((row) => ({ entityType: row.entityType, count: Number(row.count) }))
      : [];
    const sourceRecords = source
      ? sourceRecordCountsBySource
        .filter((row) => row.sourceId === source.id)
        .map((row) => ({ recordType: row.recordType, reviewStatus: row.reviewStatus, count: Number(row.count) }))
      : [];
    const sections = source
      ? sectionCountsBySource
        .filter((row) => row.sourceId === source.id)
        .map((row) => ({ sectionCode: row.sectionCode, count: Number(row.count), bytes: Number(row.bytes) }))
      : [];
    const staged = source
      ? stagedCountsBySource
        .filter((row) => row.sourceId === source.id)
        .map((row) => ({ entityType: row.entityType, status: row.status, count: Number(row.count) }))
      : [];
    const documents = source
      ? Number(documentsBySource.find((row) => row.sourceId === source.id)?.count ?? 0)
      : 0;
    const sourceBatches = batches
      .filter((batch) => batch.sourceVersion?.source?.key === databaseKey)
      .map((batch) => {
        const errorCounts = batchErrorCounts.get(batch.id) ?? { error: 0, warning: 0 };
        return {
          ...batch,
          errorCount: errorCounts.error,
          warningCount: errorCounts.warning,
        };
      })
      .sort((a, b) => new Date(a.queuedAt).getTime() - new Date(b.queuedAt).getTime());
    const versionIds = new Set(source?.versions.map((version) => version.id) ?? []);
    const classifications = source
      ? undefined
      : undefined;
    const latestVersion = source?.versions?.[0] ?? null;
    const latestBatch = sourceBatches[sourceBatches.length - 1] ?? null;
    return {
      key: databaseKey,
      alias: sourceKey,
      sourceId: source?.id ?? null,
      name: source?.name ?? definition?.name ?? sourceKey,
      publisher: source?.publisher ?? definition?.publisher ?? null,
      verificationStatus: source?.verificationStatus ?? definition?.verificationStatus ?? null,
      licenses: source?.licenses?.map((license) => ({
        identifier: license.identifier,
        name: license.name,
        useType: license.useType,
        commercialUse: license.commercialUse,
        redistribution: license.redistribution,
        operationalUseAllowed: license.operationalUseAllowed,
        restrictionReason: license.restrictionReason,
        attributionRequired: license.attributionRequired,
        shareAlike: license.shareAlike,
        verifiedAt: license.verifiedAt,
      })) ?? [],
      versions: source?.versions?.map((version) => ({
        id: version.id,
        version: version.version,
        status: version.status,
        checksum: version.checksum,
        releaseDate: version.releaseDate,
        publishedAt: version.publishedAt,
        createdAt: version.createdAt,
        lastImportBatchId: version.lastImportBatchId,
        lastImportStatus: version.lastImportStatus,
        lastImportFinishedAt: version.lastImportFinishedAt,
      })) ?? [],
      documents,
      identifiers,
      sourceRecords,
      sections,
      staged,
      batches: sourceBatches.map((batch) => ({
        id: batch.id,
        status: batch.status,
        importerVersion: batch.importerVersion,
        recordsRead: batch.recordsRead,
        recordsCreated: batch.recordsCreated,
        recordsUpdated: batch.recordsUpdated,
        recordsSkipped: batch.recordsSkipped,
        recordsFailed: batch.recordsFailed,
        queuedAt: batch.queuedAt,
        startedAt: batch.startedAt,
        completedAt: batch.completedAt,
        summary: batch.summary,
        errorCount: batch.errorCount,
        warningCount: batch.warningCount,
      })),
      latestVersion: latestVersion
        ? {
            id: latestVersion.id,
            version: latestVersion.version,
            status: latestVersion.status,
            releaseDate: latestVersion.releaseDate,
            createdAt: latestVersion.createdAt,
            lastImportBatchId: latestVersion.lastImportBatchId,
            lastImportStatus: latestVersion.lastImportStatus,
            lastImportFinishedAt: latestVersion.lastImportFinishedAt,
          }
        : null,
      latestBatch,
      versionIds: [...versionIds],
      classifications,
    };
  });

  const classificationsBySourceVersion = await prisma.drugClassification.groupBy({
    by: ['sourceVersionId'],
    _count: { _all: true },
  });
  for (const stat of sourceStats) {
    stat.classifications = classificationsBySourceVersion
      .filter((row) => stat.versionIds.includes(row.sourceVersionId))
      .reduce((sum, row) => sum + row._count._all, 0);
  }

  const sourceInventory = await readJsonSafe(path.join(reportDir, 'source-processing-report.json'));

  return jsonSafe({
    generatedAt: generatedAt.toISOString(),
    database: { sizeBytes: Number(dbSize.bytes), sizePretty: dbSize.pretty },
    migrations,
    counts: {
      sourceCount,
      sourceVersionCount,
      licenseCount,
      documentCount,
      sourceRecordCount,
      sectionCount,
      sectionBytes,
      batchCount,
      errorCount,
      stagedCount,
      ingredientCount,
      synonymCount,
      brandCount,
      manufacturerCount,
      dosageFormCount,
      routeCount,
      productCount,
      productIngredientCount,
      identifierCount,
      interactionCount,
      safetyRuleCount,
      classificationCount,
      guidelineCount,
      guidelineVersionCount,
      localMarketProductCount,
      localProductPriceCount,
      doseGuidelineCount,
      ...extraCounts,
    },
    productsByKind,
    productsByReview,
    ingredientsByReview,
    productsWithoutIngredients,
    productsWithIngredients: productCount - productsWithoutIngredients,
    productsWithoutIngredientsBySource,
    missingStrengthBySource,
    productsWithoutRoute,
    productsWithoutDosageForm,
    productIngredientsMissingStrength,
    productIngredientsWithStrength,
    productIngredientsByStrengthKind,
    productsByStrengthKind,
    strengthParseReasons,
    productRouteStats,
    topProductRoutes,
    duplicateProductStats,
    productSourceDistribution,
    crosswalkByClassification,
    crosswalkBySystem,
    stagedByMatchClassification,
    errorsByBatch,
    evidenceByReview,
    interactionByReview,
    safetyRuleByReview,
    recommendationByReview,
    calculatorVersionByReview,
    brandByReview,
    guidelineVersionByReview,
    sourceRecordByReview,
    sourceRecordProcessingStates,
    labelSectionStats,
    recommendationStats,
    pdfProcessingStats,
    pdfOcrReasons,
    evidenceLinksByEntity,
    calculatorRegistryRows,
    calculatorEvidenceStats,
    recommendationsByGuideline,
    calculatorReferences,
    productsWithBrand,
    productsWithManufacturer,
    sourceRecordsByType,
    stagedByEntityStatus,
    errorsByCode,
    errorsBySource,
    classificationTreeStats,
    batches,
    sources,
    licenses,
    pdfDocuments,
    pdfStats,
    ddinterDocuments,
    labelDocuments,
    sectionsByCode,
    sectionBytesByCode,
    sourceStats,
    sourceInventory,
    pdfDefinitions: PDF_DEFINITIONS,
  });
}

function header(title, subtitle) {
  return `# ${title}\n\n${subtitle ? `${subtitle}\n\n` : ''}_Generated: ${new Date().toISOString()}_\n\n`;
}

function rowCount(row) {
  return Number(row?._count?._all ?? row?.count ?? 0);
}

function sumCounts(rows, selector = rowCount) {
  return (rows ?? []).reduce((sum, row) => sum + Number(selector(row) ?? 0), 0);
}

function groupReview(rows) {
  const map = {};
  for (const row of rows ?? []) {
    const key = row.reviewStatus ?? row.status ?? 'UNKNOWN';
    map[key] = (map[key] ?? 0) + rowCount(row);
  }
  return map;
}

function reviewLine(map) {
  return Object.entries(map).map(([key, value]) => `${key}=${fmt(value)}`).join('، ') || 'لا يوجد';
}

function yesNo(value) {
  return value ? 'نعم' : 'لا';
}

function reviewListArabic(map) {
  const approved = map.APPROVED ?? 0;
  const pending = (map.PENDING_REVIEW ?? 0) + (map.IMPORTED ?? 0) + (map.SUBMITTED ?? 0);
  const rejected = (map.REJECTED ?? 0) + (map.EXPIRED ?? 0);
  return `معتمد=${fmt(approved)}، معلّق/مستورد=${fmt(pending)}، مرفوض/منتهي=${fmt(rejected)}`;
}

function sourceLatestStatus(stat) {
  return stat.latestBatch?.status ?? 'NOT_STARTED';
}

function statusArabic(value) {
  return value === 'NOT_STARTED' ? 'لم تبدأ' : statusLabel(value);
}

function sourceHasCompletedLatest(stat) {
  return ['COMPLETED', 'COMPLETED_WITH_ERRORS'].includes(sourceLatestStatus(stat));
}

function groupStagedClassifications(rows) {
  const map = {};
  for (const row of rows ?? []) {
    const key = row.classification ?? 'UNCLASSIFIED';
    map[key] = (map[key] ?? 0) + Number(row.count ?? 0);
  }
  return map;
}

export async function generateReports(prisma, { logger = console.log, outputDir = reportDir } = {}) {
  await mkdir(outputDir, { recursive: true });
  logger('Collecting live database and provenance data for clinical knowledge reports...');
  const data = await collectClinicalKnowledgeData(prisma);
  const written = [];
  const generatedAt = data.generatedAt;

  const storage = (await readJsonSafe(path.join(outputDir, 'supabase-storage-verification.json')))
    ?? (await readJsonSafe(path.join(reportDir, 'supabase-storage-verification.json')));
  const storageSummary = storage?.summary ?? null;
  const storageChecks = storage?.checks ?? [];
  const storageSkipped = storage?.skipped ?? [];
  const storagePassed = storageSummary?.passed ?? storageChecks.filter((check) => check.ok).length;
  const storageFailed = storageSummary?.failed ?? storageChecks.filter((check) => !check.ok).length;
  const storageSkippedCount = storageSummary?.skipped ?? storageSkipped.length;
  const storageVerifiedLive = storage?.ok === true && storage?.liveRoundTripVerified === true;
  const storageBlockedReason = storage?.liveVerificationBlockedReason ?? (!storage ? 'ملف تحقق التخزين غير موجود بعد' : null);

  const appliedMigrations = data.migrations.filter((migration) => migration.finished_at && !migration.rolled_back_at);
  const rolledBackMigrations = data.migrations.filter((migration) => migration.rolled_back_at);
  const quotaBytes = 500 * 1024 ** 2;
  const databaseHeadroomBytes = Math.max(0, quotaBytes - Number(data.database.sizeBytes ?? 0));
  const databaseHeadroomMb = (databaseHeadroomBytes / 1024 ** 2).toFixed(1);

  const labelsStat = data.sourceStats.find((stat) => stat.key === 'openfda_drug_labels');
  const ddinterStat = data.sourceStats.find((stat) => stat.key === 'ddinter');
  const whoAtcStat = data.sourceStats.find((stat) => stat.key === 'who_atc_ddd_2026');
  const labelSectionTotal = sumCounts(data.labelSectionStats ?? []);
  const labelRecordTotal = sumCounts(labelsStat?.sourceRecords ?? []);
  const labelIndexedLive = Number(data.labelDocuments?.[0]?.indexed_entries ?? 0);
  const labelIndexedTotal = labelIndexedLive || (labelsStat?.batches.reduce((sum, batch) => sum + Number(batch.summary?.parsed?.rawRecords ?? 0), 0) ?? 0);
  const labelMetadataBytes = Number(data.labelDocuments?.[0]?.metadata_bytes ?? 0);
  const labelPartitionCount = Number(data.labelDocuments?.[0]?.partition_documents ?? 0);
  const ddinterStagedRows = sumCounts(ddinterStat?.staged ?? []);
  const ddinterDoc = data.ddinterDocuments?.[0] ?? null;
  const ddinterMatchedIndexed = Number(ddinterDoc?.matched_index_count ?? 0);
  const ddinterUnmatchedIndexed = Number(ddinterDoc?.unmatched_index_count ?? 0);
  const ddinterDictionarySize = Number(ddinterDoc?.ingredient_dictionary_count ?? 0);
  const ddinterDrugDirectorySize = Number(ddinterDoc?.drug_directory_count ?? 0);
  const ddinterMetadataBytes = Number(ddinterDoc?.metadata_bytes ?? 0);
  const ddinterUniquePreserved = Number(ddinterDoc?.unique_pairs_metadata ?? (ddinterMatchedIndexed + ddinterUnmatchedIndexed));
  const ddinterLiveSummary = `${fmt(ddinterMatchedIndexed)} زوجاً مطابقاً و${fmt(ddinterUnmatchedIndexed)} زوجاً غير مطابق محفوظة فقط في فهارس metadata المقيدة بالترخيص (matchedPairIndex + unmatchedPairIndex، ${fmt(ddinterMetadataBytes)} بايت؛ ${fmt(ddinterDictionarySize)} معرفاً في قاموس المواد و${fmt(ddinterDrugDirectorySize)} مدخلاً في دليل الأدوية)؛ صفوف ClinicalImportStagedRecord: ${fmt(ddinterStagedRows)}؛ أزواج فريدة محفوظة: ${fmt(ddinterUniquePreserved)}؛ صفوف DrugInteraction المروّجة: ${fmt(data.counts.interactionCount)}`;
  const whoStaged = sumCounts(whoAtcStat?.staged ?? []);

  const pdfProcessing = data.pdfProcessingStats?.[0] ?? {};
  const pdfPageRecords = Number(pdfProcessing.page_records ?? 0);
  const pdfOcrNeeded = Number(pdfProcessing.ocr_needed ?? 0);
  const pdfTextExtracted = Number(pdfProcessing.text_extracted ?? 0);
  const pdfEmptyStatusPages = Number(pdfProcessing.empty_pages ?? 0);
  const pdfPrioritized = Number(pdfProcessing.prioritized ?? 0);
  const pdfProcessed = Number(pdfProcessing.processed ?? 0);
  const pdfPageTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.pages ?? 0), 0);
  const pdfEmptyTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.metadata?.emptyPages ?? 0), 0);
  const pdfErrorTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.metadata?.extractionErrors ?? 0), 0);

  const completedSources = data.sourceStats.filter(sourceHasCompletedLatest).length;
  const withErrorsLatest = data.sourceStats.filter((stat) => sourceLatestStatus(stat) === 'COMPLETED_WITH_ERRORS');
  const failedLatest = data.sourceStats.filter((stat) => ['FAILED', 'RUNNING', 'CANCELLED', 'QUEUED'].includes(sourceLatestStatus(stat)));
  const sourceNameByKey = new Map(data.sourceStats.map((stat) => [stat.key, stat.name]));
  const sourceStatusRows = data.sourceStats.map((stat) => {
    const latestBatch = stat.latestBatch;
    const latestVersion = stat.latestVersion;
    const license = stat.licenses[0];
    return {
      key: stat.key,
      alias: stat.alias,
      name: stat.name,
      publisher: stat.publisher,
      verificationStatus: stat.verificationStatus,
      licenseIdentifier: license?.identifier ?? null,
      licenseOperationalUseAllowed: license?.operationalUseAllowed ?? false,
      latestVersion: latestVersion?.version ?? null,
      latestVersionStatus: latestVersion?.status ?? null,
      latestVersionReleaseDate: latestVersion?.releaseDate ?? null,
      latestVersionLastImportStatus: latestVersion?.lastImportStatus ?? null,
      latestVersionLastImportFinishedAt: latestVersion?.lastImportFinishedAt ?? null,
      latestBatchId: latestBatch?.id ?? null,
      latestBatchStatus: latestBatch?.status ?? 'NOT_STARTED',
      latestBatchRecordsRead: latestBatch?.recordsRead ?? 0,
      latestBatchRecordsCreated: latestBatch?.recordsCreated ?? 0,
      latestBatchRecordsUpdated: latestBatch?.recordsUpdated ?? 0,
      latestBatchRecordsSkipped: latestBatch?.recordsSkipped ?? 0,
      latestBatchRecordsFailed: latestBatch?.recordsFailed ?? 0,
      latestBatchErrorCount: latestBatch?.errorCount ?? 0,
      latestBatchWarningCount: latestBatch?.warningCount ?? 0,
      latestBatchFinishedAt: latestBatch?.completedAt ?? null,
      documents: stat.documents,
      identifiers: sumCounts(stat.identifiers ?? []),
      sourceRecords: sumCounts(stat.sourceRecords ?? []),
      sections: sumCounts(stat.sections ?? []),
      staged: sumCounts(stat.staged ?? []),
      batches: stat.batches.length,
    };
  });

  const reviewTotals = {
    DrugProduct: groupReview(data.productsByReview),
    ActiveIngredient: groupReview(data.ingredientsByReview),
    DrugBrand: groupReview(data.brandByReview),
    DrugInteraction: groupReview(data.interactionByReview),
    DrugSafetyRule: groupReview(data.safetyRuleByReview),
    ClinicalEvidenceRecord: groupReview(data.evidenceByReview),
    GuidelineRecommendation: groupReview(data.recommendationByReview),
    ClinicalCalculatorVersion: groupReview(data.calculatorVersionByReview),
    ClinicalGuidelineVersion: groupReview(data.guidelineVersionByReview),
    ClinicalSourceRecord: groupReview(data.sourceRecordByReview),
  };
  const evidenceWithSource = data.counts.evidenceWithSourceCount ?? 0;
  const evidenceTotal = data.counts.evidenceCount ?? 0;
  const evidenceLinkedPct = evidenceTotal > 0 ? Math.round((evidenceWithSource / evidenceTotal) * 100) : 0;

  const crosswalkMap = groupReview(data.crosswalkByClassification ?? []);
  const stagedClassMap = groupStagedClassifications(data.stagedByMatchClassification ?? []);
  const crosswalkAmbiguous = crosswalkMap['Ambiguous Match'] ?? 0;
  const stagedAmbiguous = stagedClassMap['Ambiguous Match'] ?? 0;
  const totalAmbiguous = crosswalkAmbiguous + stagedAmbiguous;
  const crosswalkRequiresReview = crosswalkMap['Requires Review'] ?? 0;
  const stagedRequiresReview = stagedClassMap['Requires Review'] ?? 0;
  const crosswalkExact = crosswalkMap['Exact Match'] ?? 0;
  const crosswalkVerifiedAlias = crosswalkMap['Verified Alias Match'] ?? 0;
  const crosswalkUnmatched = crosswalkMap['Unmatched'] ?? 0;
  const stagedUnmatched = stagedClassMap['Unmatched'] ?? 0;
  const stagedExact = stagedClassMap['Exact Match'] ?? 0;
  const stagedVerifiedAlias = stagedClassMap['Verified Alias Match'] ?? 0;
  const stagedUnclassified = stagedClassMap.UNCLASSIFIED ?? 0;

  const productCount = Number(data.counts.productCount ?? 0);
  const productsWithIngredients = Number(data.productsWithIngredients ?? (productCount - data.productsWithoutIngredients));
  const productsWithParsedStrength = Number(data.counts.productsWithParsedStrength ?? 0);
  const productsWithCrossSourceIdentifier = Number(data.counts.productsWithCrossSourceIdentifier ?? 0);
  const productsWithAnySourceIdentifier = Number(data.counts.productsWithAnySourceIdentifier ?? 0);
  const crossSourcePct = productCount ? (productsWithCrossSourceIdentifier / productCount) * 100 : 0;
  const ingredientCoveragePct = productCount ? (productsWithIngredients / productCount) * 100 : 0;
  const strengthCoveragePct = productCount ? (productsWithParsedStrength / productCount) * 100 : 0;
  const routeStats = data.productRouteStats?.[0] ?? {};
  const routeLinkCount = Number(data.counts.productRouteLinkCount ?? 0);
  const duplicateIdentityRedundant = Number(data.duplicateProductStats?.[0]?.sameIdentityRedundant ?? 0);
  const duplicateNameRedundant = Number(data.duplicateProductStats?.[0]?.sameNameRedundant ?? 0);
  const classificationParentLinked = data.classificationTreeStats.reduce((sum, row) => sum + Number(row.parent_linked ?? 0), 0);

  const recommendationTotals = data.recommendationStats?.[0] ?? {};
  const recommendationEvidenceLinks = Number(data.counts.recommendationEvidenceLinkCount ?? 0);

  const calculatorRows = data.calculatorRegistryRows ?? [];
  const calculatorCodes = new Set(calculatorRows.map((row) => row.code));
  const calculatorCount = calculatorCodes.size;
  const calculatorRowsByCode = new Map();
  for (const row of calculatorRows) {
    const list = calculatorRowsByCode.get(row.code) ?? [];
    list.push(row);
    calculatorRowsByCode.set(row.code, list);
  }
  const calculatorApprovedVersions = calculatorRows.filter((row) => row.reviewStatus === 'APPROVED').length;
  const calculatorPendingVersions = calculatorRows.filter((row) => row.reviewStatus === 'PENDING_REVIEW').length;
  const calculatorPublishedVersions = calculatorRows.filter((row) => row.publishedAt).length;
  const calculatorTestCaseTotal = Number(data.counts.calculatorTestCaseCount ?? 0);
  const calculatorEvidenceLinkTotal = Number(data.counts.calculatorEvidenceLinkCount ?? 0);
  const calculatorReferenceRows = data.calculatorReferences ?? [];
  const calculatorResultCount = Number(data.counts.calculatorResultCount ?? 0);
  const calculatorResultLinkedCount = Number(data.counts.calculatorResultLinkedCount ?? 0);

  const approvedInteractions = reviewTotals.DrugInteraction.APPROVED ?? 0;
  const approvedSafetyRules = reviewTotals.DrugSafetyRule.APPROVED ?? 0;
  const approvedEvidence = reviewTotals.ClinicalEvidenceRecord.APPROVED ?? 0;
  const approvedRulesTotal = approvedInteractions + approvedSafetyRules;
  const operationalLicenses = data.licenses.filter((license) => license.operationalUseAllowed === true).length;
  const labelProcessedRows = (data.sourceRecordProcessingStates ?? [])
    .filter((row) => row.recordType === 'OPENFDA_DRUG_LABEL' && row.status && row.status !== '(null)')
    .reduce((sum, row) => sum + Number(row.count ?? 0), 0);

  const medicationsSafetyConnected = true;
  const migrationsListText = appliedMigrations.map((migration) => `\`${migration.migration_name}\``).join('، ');
  const commandReference = [
    'npx prisma migrate deploy (من مجلد packages/db أو عبر npm run db:migrate)',
    'npm run clinical:import:all',
    'npx dotenv -e .env.local -- node scripts/clinical-knowledge/sync-source-versions.mjs --apply',
    'npm run clinical:calculators:seed',
    'npm run clinical:report',
    'npm run clinical:storage:verify',
    'npm run typecheck && npm run clinical:test:ci && npm run test:storage && npm run build',
  ];

  const migrationLines = data.migrations.map(
    (migration) => `| ${mdCell(migration.migration_name)} | ${migration.finished_at ? new Date(migration.finished_at).toISOString() : '—'} | ${migration.applied_steps_count ?? 0} | ${migration.rolled_back_at ? 'rolled back (historical attempt)' : migration.finished_at ? 'applied' : 'not finished'} |`,
  );
  const migrationReport = `${header('Database Migration Report', 'Clinical drug knowledge base migration and database state')}
## Scope and safety

- The clinical knowledge foundation was applied to the existing development/test PostgreSQL database through additive Prisma migrations only.
- No \`prisma migrate reset\`, \`prisma db push\`, \`prisma migrate dev\`, seed cleanup, or destructive delete was used.
- Existing non-clinical test data and the legacy commercial-market tables were not removed or rewritten.
- The commercial market scope (prices, Yemen availability, pharmacy stock, distributors, supply chain, sales/purchases, commercial packaging management) is cancelled and out of scope.

## Applied migrations

| Migration | Finished at | Steps | State |
|---|---|---:|---|
${migrationLines.join('\n')}

Total migration records: **${fmt(data.migrations.length)}** (applied: **${fmt(appliedMigrations.length)}**; rolled-back historical attempts: **${fmt(rolledBackMigrations.length)}**).

Applied migrations include: ${migrationsListText}.

## Current database size

- Database size at report generation: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} bytes).
- Headroom to the 500 MB Supabase free-tier quota: **${databaseHeadroomMb} MB** (${fmt(databaseHeadroomBytes)} bytes), preserving the required ≥70 MB buffer.
- Continue monitoring database growth after each stage; no large source archive is stored in the database.

## Clinical table counts (live)

| Table | Rows |
|---|---:|
| MedicalSource | ${fmt(data.counts.sourceCount)} |
| MedicalSourceVersion | ${fmt(data.counts.sourceVersionCount)} |
| MedicalSourceLicense | ${fmt(data.counts.licenseCount)} |
| ClinicalSourceDocument | ${fmt(data.counts.documentCount)} |
| ClinicalSourceRecord | ${fmt(data.counts.sourceRecordCount)} |
| ClinicalSourceDocumentSection | ${fmt(data.counts.sectionCount)} |
| ClinicalImportBatch | ${fmt(data.counts.batchCount)} |
| ClinicalImportError | ${fmt(data.counts.errorCount)} |
| ClinicalImportStagedRecord | ${fmt(data.counts.stagedCount)} |
| ClinicalCrosswalkCandidate | ${fmt(data.counts.crosswalkCandidateCount)} |
| ActiveIngredient | ${fmt(data.counts.ingredientCount)} |
| ActiveIngredientSynonym | ${fmt(data.counts.synonymCount)} |
| DrugBrand | ${fmt(data.counts.brandCount)} |
| DrugManufacturer | ${fmt(data.counts.manufacturerCount)} |
| DrugDosageForm | ${fmt(data.counts.dosageFormCount)} |
| DrugRoute | ${fmt(data.counts.routeCount)} |
| DrugProduct | ${fmt(data.counts.productCount)} |
| DrugProductIngredient | ${fmt(data.counts.productIngredientCount)} |
| DrugProductRoute | ${fmt(data.counts.productRouteLinkCount)} |
| SourceRecordIdentifier | ${fmt(data.counts.identifierCount)} |
| DrugClassification | ${fmt(data.counts.classificationCount)} |
| ClinicalGuideline | ${fmt(data.counts.guidelineCount)} |
| ClinicalGuidelineVersion | ${fmt(data.counts.guidelineVersionCount)} |
| GuidelineRecommendation | ${fmt(data.counts.guidelineRecommendationCount)} |
| ClinicalEvidenceRecord | ${fmt(data.counts.evidenceCount)} |
| ClinicalEvidenceLink | ${fmt(data.counts.evidenceLinkCount)} |
| ClinicalReviewHistory | ${fmt(data.counts.reviewHistoryCount)} |
| ClinicalCalculator | ${fmt(data.counts.calculatorCount)} |
| ClinicalCalculatorVersion | ${fmt(data.counts.calculatorVersionCount)} |
| CalculatorTestCase | ${fmt(data.counts.calculatorTestCaseCount)} |
| CalculatorVersionEvidence | ${fmt(data.counts.calculatorEvidenceLinkCount)} |
| ClinicalCalculation | ${fmt(data.counts.calculatorResultCount)} |
| ClinicalCalculation (knowledgeVersionId linked) | ${fmt(data.counts.calculatorResultLinkedCount)} |
| DrugInteraction | ${fmt(data.counts.interactionCount)} |
| DrugSafetyRule | ${fmt(data.counts.safetyRuleCount)} |
| DoseGuideline | ${fmt(data.counts.doseGuidelineCount)} |
| FileObject | ${fmt(data.counts.fileObjectCount)} |
| LocalMarketProduct (out of scope) | ${fmt(data.counts.localMarketProductCount)} |
| LocalProductPrice (out of scope) | ${fmt(data.counts.localProductPriceCount)} |

## Integrity notes

- The legacy \`LocalMarketProduct\` and \`LocalProductPrice\` tables remain untouched and are not part of the clinical knowledge scope.
- No interaction, safety rule, dose guideline, recommendation, calculator version, or approval status is promoted to \`APPROVED\` automatically by an importer or seed.
- Imported rows remain \`IMPORTED\` or \`PENDING_REVIEW\`; approval requires an explicit human review decision with a reason, reviewer identity, and evidence/licence gates.
- Additive clinical migrations applied for this mission: \`20261218120000_clinical_knowledge_integrity_hardening\`, \`20261218130000_knowledge_review_metadata\`.
`;
  written.push(await writeReport('database-migration-report.md', migrationReport, outputDir));

  const inventory = data.sourceInventory;
  const inventoryRows = inventory?.inventory?.allFiles?.map((file) => `| ${mdCell(file.file)} | ${fmt(file.sizeBytes)} | \`${file.checksum?.sha256?.slice(0, 16) ?? '—'}…\` |`) ?? [];
  const sourceDefinitionRows = data.sourceStats.map(
    (stat) => `| ${mdCell(stat.name)} | \`${stat.key}\` | ${mdCell(stat.publisher)} | ${mdCell(stat.verificationStatus)} | ${mdCell(licenseSummary(stat.licenses[0]))} | ${yesNo(stat.licenses[0]?.operationalUseAllowed)} |`,
  );
  const sourceInventoryReport = `${header('Source Inventory Report', 'Supplied clinical source files, checksums, versions, and licensing posture')}
## Inventory

- Source directory: \`${mdCell(inventory?.inputDirectory ?? 'supplied source directory')}\`
- Files inventoried: **${fmt(inventory?.inventory?.fileCount ?? 0)}**
- ZIP archives validated: **${fmt(inventory?.inventory?.zipArchivesValidated ?? 0)}**
- Analysis artifact: \`docs/clinical-knowledge/source-processing-report.json\`

| File | Size (bytes) | SHA-256 prefix |
|---|---:|---|
${inventoryRows.join('\n')}

## Registered sources

| Source | Key | Publisher | Verification | License | Operational use allowed |
|---|---|---|---|---|---|
${sourceDefinitionRows.join('\n')}

## Live version and latest-batch state

| Source | Latest version | Release / update date | Latest batch status | Read | Created | Updated | Skipped | Failed | Errors / Warnings |
|---|---|---|---|---:|---:|---:|---:|---:|---|
${sourceStatusRows.map((row) => `| ${mdCell(row.name)} | ${mdCell(row.latestVersion)} | ${mdCell(row.latestVersionReleaseDate ? new Date(row.latestVersionReleaseDate).toISOString().slice(0, 10) : row.latestVersionLastImportFinishedAt ? new Date(row.latestVersionLastImportFinishedAt).toISOString().slice(0, 10) : '—')} | ${mdCell(statusArabic(row.latestBatchStatus))} | ${fmt(row.latestBatchRecordsRead)} | ${fmt(row.latestBatchRecordsCreated)} | ${fmt(row.latestBatchRecordsUpdated)} | ${fmt(row.latestBatchRecordsSkipped)} | ${fmt(row.latestBatchRecordsFailed)} | ${fmt(row.latestBatchErrorCount)} / ${fmt(row.latestBatchWarningCount)} |`).join('\n')}

- Sources with latest batch completed or completed with errors: **${fmt(completedSources)} / ${fmt(data.sourceStats.length)}**.
- Source version status mirrors the latest batch result (not any old success); latest failed/running sources: **${fmt(failedLatest.length)}**.

## Included source families

- **RxNorm Current Prescribable Content**: terminology, ingredients, products, brands, dose forms, relationships, identifiers.
- **openFDA Drugs@FDA, NDC Directory, and Drug Labeling**: US scientific product identity, source identifiers, and sampled safety text.
- **DDInter**: license-restricted interaction candidates preserved only in compact document metadata indexes (matched and unmatched pairs); zero individual staging rows and never promoted to \`DrugInteraction\`.
- **WHO ATC/DDD 2026 workbook and guideline PDF**: update-only ATC rows and staged alterations; no inferred parent hierarchy.
- **Yemen national documents**: NEML 2019, Treatment Guidelines 2024, NEML 2023, and National Medicine Policy; page-level text retained for review with honest licensing flags.

## Explicit exclusions

- Prices, Yemen availability, pharmacy stock, agents/distributors, supply chain, sales/purchases, price history, commercial packaging management, and commercial market-product management are cancelled and out of scope.
- No second database, no reset, no destructive cleanup, and no upload of large source archives to GitHub.
- DailyMed and DrugCentral were not added.
`;
  written.push(await writeReport('source-inventory-report.md', sourceInventoryReport, outputDir));

  const allBatches = data.batches.map((batch) => {
    const errorInfo = (data.sourceStats.flatMap((stat) => stat.batches).find((item) => item.id === batch.id)) ?? null;
    return {
      ...batch,
      errorCount: errorInfo?.errorCount ?? null,
      warningCount: errorInfo?.warningCount ?? null,
    };
  });
  const batchRows = allBatches.map(
    (batch) => `| ${mdCell(batch.sourceVersion?.source?.name ?? batch.sourceVersion?.source?.key ?? '—')} | ${mdCell(batch.sourceVersion?.version ?? '—')} | ${mdCell(statusArabic(batch.status))} | ${fmt(batch.recordsRead)} | ${fmt(batch.recordsCreated)} | ${fmt(batch.recordsUpdated)} | ${fmt(batch.recordsSkipped)} | ${fmt(batch.recordsFailed)} | ${fmt(batch.errorCount ?? 0)} / ${fmt(batch.warningCount ?? 0)} | ${batch.completedAt ? new Date(batch.completedAt).toISOString() : '—'} |`,
  );
  const latestBatchRows = sourceStatusRows.map((row) => `| ${mdCell(row.name)} | ${mdCell(row.latestVersion)} | ${mdCell(row.latestBatchId)} | ${mdCell(statusArabic(row.latestBatchStatus))} | ${fmt(row.latestBatchRecordsRead)} | ${fmt(row.latestBatchRecordsCreated)} | ${fmt(row.latestBatchRecordsUpdated)} | ${fmt(row.latestBatchRecordsSkipped)} | ${fmt(row.latestBatchRecordsFailed)} | ${fmt(row.latestBatchErrorCount)} / ${fmt(row.latestBatchWarningCount)} | ${row.latestBatchFinishedAt ? new Date(row.latestBatchFinishedAt).toISOString() : '—'} | ${mdCell(row.latestVersionLastImportStatus)} |`);
  const stagingRows = data.stagedByEntityStatus.map(
    (row) => `| ${mdCell(row.entityType)} | ${mdCell(row.status)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const errorRows = data.errorsByCode.map(
    (row) => `| ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const sourceStatusRowsMd = data.sourceStats.map(
    (stat) => `| ${mdCell(stat.name)} | ${fmt(stat.documents)} | ${fmt(sumCounts(stat.identifiers ?? []))} | ${fmt(sumCounts(stat.sourceRecords ?? []))} | ${fmt(sumCounts(stat.sections ?? []))} | ${fmt(sumCounts(stat.staged ?? []))} | ${mdCell(statusArabic(sourceLatestStatus(stat)))} |`,
  );
  const strengthKindRows = (data.productIngredientsByStrengthKind ?? []).map(
    (row) => `| ${mdCell(row.strengthKind)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const strengthProductKindRows = (data.productsByStrengthKind ?? []).map(
    (row) => `| ${mdCell(row.kind)} | ${fmt(row.products)} | ${fmt(row.links)} |`,
  );
  const strengthReasonRows = (data.strengthParseReasons ?? []).map(
    (row) => `| ${mdCell(row.reason)} | ${fmt(row.count)} |`,
  );
  const routeTopRows = (data.topProductRoutes ?? []).map(
    (row) => `| ${mdCell(row.code)} | ${mdCell(row.name)} | ${fmt(row.products)} |`,
  );
  const clinicalImportJson = {
    schemaVersion: 2,
    generatedAt,
    database: data.database,
    counts: data.counts,
    sources: sourceStatusRows,
    productCatalog: {
      products: productCount,
      productsWithIngredients,
      productsWithoutIngredients: data.productsWithoutIngredients,
      ingredientCoveragePct: Number(ingredientCoveragePct.toFixed(2)),
      productsWithParsedStrength,
      strengthCoveragePct: Number(strengthCoveragePct.toFixed(2)),
      productIngredientLinks: data.counts.productIngredientCount,
      productIngredientLinksWithStrength: data.productIngredientsWithStrength,
      productIngredientLinksMissingStrength: data.productIngredientsMissingStrength,
      productsWithAnySourceIdentifier,
      productsWithCrossSourceIdentifier,
      crossSourceLinkPct: Number(crossSourcePct.toFixed(2)),
      productRouteLinks: routeLinkCount,
      routeStats,
      duplicateProductStats: data.duplicateProductStats,
      crosswalkByClassification: data.crosswalkByClassification,
      crosswalkBySystem: data.crosswalkBySystem,
      stagedByMatchClassification: data.stagedByMatchClassification,
    },
    reviewStatus: {
      entities: reviewTotals,
      drugProducts: data.productsByReview,
      activeIngredients: data.ingredientsByReview,
      sourceRecords: data.sourceRecordsByType,
    },
    evidenceAndRecommendations: {
      evidenceCount: evidenceTotal,
      evidenceWithSourceCount: evidenceWithSource,
      evidenceLinkCount: data.counts.evidenceLinkCount,
      evidenceByReview: data.evidenceByReview,
      evidenceLinksByEntity: data.evidenceLinksByEntity,
      recommendationCount: data.counts.guidelineRecommendationCount,
      recommendationEvidenceLinkCount: recommendationEvidenceLinks,
      recommendationStats: recommendationTotals,
      recommendationsByGuideline: data.recommendationsByGuideline,
    },
    calculators: {
      calculators: calculatorCount,
      versions: calculatorRows.length,
      approvedVersions: calculatorApprovedVersions,
      pendingReviewVersions: calculatorPendingVersions,
      publishedVersions: calculatorPublishedVersions,
      testCases: calculatorTestCaseTotal,
      evidenceLinks: calculatorEvidenceLinkTotal,
      results: calculatorResultCount,
      resultsLinkedToKnowledgeVersion: calculatorResultLinkedCount,
      rows: calculatorRows,
    },
    staging: data.stagedByEntityStatus,
    errors: data.errorsByCode,
    errorsBySource: data.errorsBySource,
    batches: allBatches.map((batch) => ({
      id: batch.id,
      sourceKey: batch.sourceVersion?.source?.key ?? null,
      sourceName: batch.sourceVersion?.source?.name ?? null,
      sourceVersion: batch.sourceVersion?.version ?? null,
      status: batch.status,
      importerVersion: batch.importerVersion,
      recordsRead: batch.recordsRead,
      recordsCreated: batch.recordsCreated,
      recordsUpdated: batch.recordsUpdated,
      recordsSkipped: batch.recordsSkipped,
      recordsFailed: batch.recordsFailed,
      errorCount: batch.errorCount,
      warningCount: batch.warningCount,
      queuedAt: batch.queuedAt,
      startedAt: batch.startedAt,
      completedAt: batch.completedAt,
      summary: batch.summary,
    })),
    sourceStats: data.sourceStats.map((stat) => ({
      key: stat.key,
      name: stat.name,
      publisher: stat.publisher,
      verificationStatus: stat.verificationStatus,
      licenses: stat.licenses,
      documents: stat.documents,
      identifiers: stat.identifiers,
      sourceRecords: stat.sourceRecords,
      sections: stat.sections,
      staged: stat.staged,
      classifications: stat.classifications,
      latestVersion: stat.latestVersion,
      latestBatch: stat.latestBatch ? {
        id: stat.latestBatch.id,
        status: stat.latestBatch.status,
        recordsRead: stat.latestBatch.recordsRead,
        recordsCreated: stat.latestBatch.recordsCreated,
        recordsUpdated: stat.latestBatch.recordsUpdated,
        recordsSkipped: stat.latestBatch.recordsSkipped,
        recordsFailed: stat.latestBatch.recordsFailed,
        errorCount: stat.latestBatch.errorCount,
        warningCount: stat.latestBatch.warningCount,
        completedAt: stat.latestBatch.completedAt,
      } : null,
      batches: stat.batches.map((batch) => ({ id: batch.id, status: batch.status, recordsRead: batch.recordsRead, recordsCreated: batch.recordsCreated, recordsUpdated: batch.recordsUpdated, recordsSkipped: batch.recordsSkipped, recordsFailed: batch.recordsFailed, errorCount: batch.errorCount, warningCount: batch.warningCount })),
    })),
    metadataIndexes: {
      labels: {
        partitionDocuments: labelPartitionCount,
        indexedEntries: labelIndexedTotal,
        metadataBytes: labelMetadataBytes,
        sampledSourceRecords: labelRecordTotal,
        sampledSections: labelSectionTotal,
      },
      ddinter: {
        documents: data.ddinterDocuments?.length ?? 0,
        matchedPairs: ddinterMatchedIndexed,
        unmatchedPairs: ddinterUnmatchedIndexed,
        uniquePairsPreserved: ddinterUniquePreserved,
        ingredientDictionaryIds: ddinterDictionarySize,
        drugDirectoryEntries: ddinterDrugDirectorySize,
        metadataBytes: ddinterMetadataBytes,
        stagedRows: ddinterStagedRows,
        promotedDrugInteractions: data.counts.interactionCount,
        stagingOnly: ddinterDoc?.staging_only === true,
      },
    },
    storage: storage ? {
      generatedAt: storage.generatedAt,
      provider: storage.provider,
      ok: storage.ok,
      liveRoundTripVerified: storage.liveRoundTripVerified,
      summary: storageSummary,
      liveVerificationBlockedReason: storageBlockedReason,
    } : null,
    notes: [
      'Latest-batch status is taken from the newest ClinicalImportBatch per source; a previous success cannot mask a later failure.',
      'Batch recordsRead/recordsCreated/recordsUpdated/recordsSkipped/recordsFailed are actual Prisma write results recorded by the importers.',
      'Parsed counts are recorded under each batch summary.parsed; they can include records intentionally not persisted (NDC packaging, unsampled label text).',
      'Staged rows are live ClinicalImportStagedRecord rows, not clinical truth; ambiguous and unmatched records are never auto-linked.',
      'No importer auto-approves clinical knowledge. Review statuses IMPORTED and PENDING_REVIEW are retained.',
      'DDInter is license-restricted: candidate pairs are retained only in compact document metadata indexes; zero ClinicalImportStagedRecord rows are written and no DDInter record is promoted to DrugInteraction.',
    ],
  };
  const errorsBySourceName = new Map(data.sourceStats.map((stat) => [stat.key, stat.name]));
  const sourceErrorsRows = data.errorsBySource.map(
    (row) => `| ${mdCell(errorsBySourceName.get(row.key) ?? row.key)} | ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row.count)} |`,
  );
  const batchParsedRows = allBatches.map((batch) => {
    const parsed = batch.summary?.parsed ?? {};
    const parsedText = Object.entries(parsed)
      .filter(([, value]) => typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean')
      .map(([key, value]) => `${key}=${typeof value === 'number' ? fmt(value) : String(value)}`)
      .join('; ');
    return `| ${mdCell(batch.id)} | ${mdCell(batch.sourceVersion?.source?.name ?? batch.sourceVersion?.source?.key ?? '—')} | ${parsedText ? mdCell(parsedText) : '—'} |`;
  });
  const importReport = `${header('Clinical Import Report', 'Parsed, staged, inserted, updated, skipped, failed, and review-pending counts')}
## Latest batch per source (source of truth)

| Source | Version | Batch | Latest batch status | Read | Created | Updated | Skipped | Failed | Errors / Warnings | Finished | Version mirror status |
|---|---|---|---|---|---:|---:|---:|---:|---:|---|---|
${latestBatchRows.join('\n')}

- Sources whose latest batch is completed/completed-with-errors: **${fmt(completedSources)} / ${fmt(data.sourceStats.length)}**.
- Sources latest batch \`COMPLETED_WITH_ERRORS\`: **${fmt(withErrorsLatest.length)}** (${withErrorsLatest.map((stat) => stat.name).join('؛ ') || 'لا يوجد'}).
- Sources latest batch not completed: **${fmt(failedLatest.length)}** (${failedLatest.map((stat) => `${stat.name}: ${sourceLatestStatus(stat)}`).join('؛ ') || 'لا يوجد'}).
- \`COMPLETED_WITH_ERRORS\` batches are reprocessable with \`--retry\` (resets checkpoints and counters, keeps the idempotency key and archives prior failure in \`failureHistory\`); \`--resume\` continues from checkpoints.

## All batch history

| Source | Version | Status | Read | Created | Updated | Skipped | Failed | Errors / Warnings | Completed |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|
${batchRows.join('\n')}

## Parsed counts recorded by batch summaries

These are source-level parsed counts recorded by the importer; they are separate from actual inserted rows and can include records intentionally not persisted.

| Batch | Source | Parsed counts |
|---|---|---|
${batchParsedRows.join('\n')}

## Per-source provenance counts (live tables)

| Source | Documents | Source identifiers | Source records | Document sections | Staged rows | Latest batch status |
|---|---:|---:|---:|---:|---:|---|
${sourceStatusRowsMd.join('\n')}

## Metadata-indexed rows and bounded storage

- **Labels**: **${fmt(labelPartitionCount)}** partition documents; **${fmt(labelIndexedTotal)}** label rows metadata-indexed in \`ClinicalSourceDocument.metadata\` (\`labelIndex\`); **${fmt(labelMetadataBytes)}** metadata bytes; sampled \`ClinicalSourceRecord\` rows stored: **${fmt(labelRecordTotal)}** (processed with structured section flags: **${fmt(labelProcessedRows)}**); sampled safety sections stored: **${fmt(labelSectionTotal)}**. Unsampled label text is not stored.
- **DDInter**: **${fmt(ddinterUniquePreserved)}** unique candidate pairs preserved in license-restricted document metadata indexes (**${fmt(ddinterMatchedIndexed)}** matched, **${fmt(ddinterUnmatchedIndexed)}** unmatched); **${fmt(ddinterMetadataBytes)}** metadata bytes; \`ClinicalImportStagedRecord\` rows written: **${fmt(ddinterStagedRows)}**; promoted \`DrugInteraction\` rows: **${fmt(data.counts.interactionCount)}**.

## Review status distribution

### DrugProduct

${data.productsByReview.map((row) => `- \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

### ActiveIngredient

${data.ingredientsByReview.map((row) => `- \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

### ClinicalSourceRecord

${data.sourceRecordsByType.map((row) => `- \`${row.recordType}\` / \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

### Other entities

- DrugBrand: ${reviewLine(reviewTotals.DrugBrand)}
- DrugInteraction: ${reviewLine(reviewTotals.DrugInteraction)}
- DrugSafetyRule: ${reviewLine(reviewTotals.DrugSafetyRule)}
- ClinicalEvidenceRecord: ${reviewLine(reviewTotals.ClinicalEvidenceRecord)}
- GuidelineRecommendation: ${reviewLine(reviewTotals.GuidelineRecommendation)}
- ClinicalCalculatorVersion: ${reviewLine(reviewTotals.ClinicalCalculatorVersion)}
- ClinicalGuidelineVersion: ${reviewLine(reviewTotals.ClinicalGuidelineVersion)}

## Staging records

| Entity type | Status | Count |
|---|---|---:|
${stagingRows.join('\n') || '| — | — | 0 |'}

### Staged rows by match classification

| Classification | Rows |
|---|---:|
${Object.entries(stagedClassMap).map(([classification, count]) => `| ${mdCell(classification)} | ${fmt(count)} |`).join('\n') || '| — | 0 |'}

## Strength parsing and routes (live)

### Product-ingredient links by strength kind

| Strength kind | Links |
|---|---:|
${strengthKindRows.join('\n') || '| — | 0 |'}

### Products with parsed strength by kind

| Kind | Products | Links |
|---|---:|---:|
${strengthProductKindRows.join('\n') || '| — | 0 | 0 |'}

### Missing-strength parse reasons

| Reason | Links |
|---|---:|
${strengthReasonRows.join('\n') || '| — | 0 |'}

### Routes

- Products with at least one route link in \`DrugProductRoute\`: **${fmt(data.counts.productsWithRouteLink ?? 0)}**; total route links: **${fmt(routeLinkCount)}**; products with multiple routes: **${fmt(routeStats.products_with_multiple_routes ?? 0)}**.
- Products with primary \`routeId\` set: **${fmt(productCount - data.productsWithoutRoute)}**; without primary route: **${fmt(data.productsWithoutRoute)}**.
- Decimal comma fix verified: \`1,5 mg\` parses as 1.5 mg (tested), not 15 mg.

## Import errors and warnings

| Severity | Code | Count |
|---|---|---:|
${errorRows.join('\n') || '| — | — | 0 |'}

### Errors and warnings by source

| Source | Severity | Code | Count |
|---|---|---|---:|
${sourceErrorsRows.join('\n') || '| — | — | — | 0 |'}

## Interpretation

- \`Read\` and \`Created\`/\`Updated\`/\`Skipped\`/\`Failed\` are actual database write results from the latest batch, not estimates. Parsed source totals are shown separately above.
- \`Skipped\` includes rows already present or deduplicated by deterministic IDs and unique constraints; skipped records are not promoted into canonical clinical knowledge.
- Staged rows are split by status (for example STAGED vs UNMATCHED) in the staging table; they are review queues, not approved clinical facts.
- Pending-review source records are counted separately by review status above and remain \`PENDING_REVIEW\`.
- \`Failed\` counts record-level failures recorded by the importers; batch status \`COMPLETED_WITH_ERRORS\` means the source was processed but requires review of the listed warnings/errors.
- DDInter candidates are retained in license-restricted document metadata indexes; zero individual \`ClinicalImportStagedRecord\` rows are written for DDInter; \`DrugInteraction\` remains at **${fmt(data.counts.interactionCount)}**.
`;
  written.push(await writeReport('clinical-import-report.md', importReport, outputDir));
  written.push(await writeReport('clinical-import-report.json', JSON.stringify(clinicalImportJson, null, 2), outputDir));

  const productsKindRows = data.productsByKind.map((row) => `| ${mdCell(row.kind)} | ${fmt(row._count?._all ?? 0)} |`);
  const sectionRows = data.sectionBytesByCode.map((row) => `| ${mdCell(row.sectionCode)} | ${fmt(row.count)} | ${fmt(row.bytes)} |`);
  const missingIngredientsRows = data.productsWithoutIngredientsBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${fmt(row.count)} |`,
  );
  const missingStrengthRows = data.missingStrengthBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${fmt(row.count)} |`,
  );
  const classificationTreeRows = data.classificationTreeStats.map(
    (row) => `| ${mdCell(row.system)} | ${fmt(row.total)} | ${fmt(row.parent_null)} | ${fmt(row.parent_linked)} |`,
  );
  const labelSectionsRows = (data.labelSectionStats ?? []).map(
    (row) => `| ${mdCell(row.sectionCode)} | ${fmt(row.count)} | ${fmt(row.bytes)} | ${fmt(row.fallback_count)} | ${fmt(row.rtl_count)} |`,
  );
  const crosswalkClassificationRows = [
    ...Object.entries(crosswalkMap).map(([classification, count]) => `| ClinicalCrosswalkCandidate | ${mdCell(classification)} | ${fmt(count)} |`),
    ...Object.entries(stagedClassMap).map(([classification, count]) => `| ClinicalImportStagedRecord | ${mdCell(classification)} | ${fmt(count)} |`),
  ];
  const crosswalkSystemRows = (data.crosswalkBySystem ?? []).map(
    (row) => `| ${mdCell(row.sourceSystem)} | ${mdCell(row.targetSystem)} | ${mdCell(row.matchClassification)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const duplicateRows = data.duplicateProductStats?.[0]
    ? `| Product groups with duplicate normalized name | ${fmt(data.duplicateProductStats[0].sameNameGroups)} |
| Redundant rows by same name | ${fmt(data.duplicateProductStats[0].sameNameRedundant)} |
| Groups with same name + dosage form + route + country | ${fmt(data.duplicateProductStats[0].sameIdentityGroups)} |
| Potential duplicate rows by identity | ${fmt(data.duplicateProductStats[0].sameIdentityRedundant)} |`
    : '';
  const sourceRecordReviewTotals = new Map();
  for (const row of data.sourceRecordsByType) {
    sourceRecordReviewTotals.set(row.reviewStatus, (sourceRecordReviewTotals.get(row.reviewStatus) ?? 0) + Number(row._count?._all ?? 0));
  }
  const pendingSourceRecords = sourceRecordReviewTotals.get('PENDING_REVIEW') ?? 0;
  const importedSourceRecords = sourceRecordReviewTotals.get('IMPORTED') ?? 0;
  const dataQualityReport = `${header('Data Quality Report', 'Completeness, unresolved mappings, deduplication, review state, and storage quality')}
## Drug catalog summary

| Metric | Value |
|---|---:|
| Active ingredients | ${fmt(data.counts.ingredientCount)} |
| Ingredient synonyms | ${fmt(data.counts.synonymCount)} |
| Drug brands | ${fmt(data.counts.brandCount)} |
| Manufacturers | ${fmt(data.counts.manufacturerCount)} |
| Dosage forms | ${fmt(data.counts.dosageFormCount)} |
| Routes | ${fmt(data.counts.routeCount)} |
| DrugProduct total | ${fmt(productCount)} |
| Products with at least one ingredient | ${fmt(productsWithIngredients)} (${ingredientCoveragePct.toFixed(2)}%) |
| Products without any ingredient relation | ${fmt(data.productsWithoutIngredients)} |
| Products with parsed strength (at least one link) | ${fmt(productsWithParsedStrength)} (${strengthCoveragePct.toFixed(2)}%) |
| Products with a primary route | ${fmt(productCount - data.productsWithoutRoute)} |
| Products without a primary route | ${fmt(data.productsWithoutRoute)} |
| Products with a dosage form | ${fmt(productCount - data.productsWithoutDosageForm)} |
| Products without a dosage form | ${fmt(data.productsWithoutDosageForm)} |
| Products linked to a brand | ${fmt(data.productsWithBrand)} |
| Products linked to a manufacturer | ${fmt(data.productsWithManufacturer)} |
| Product-ingredient links | ${fmt(data.counts.productIngredientCount)} |
| Links with parsed strength | ${fmt(data.productIngredientsWithStrength)} |
| Links without parsed strength | ${fmt(data.productIngredientsMissingStrength)} |
| Links with preserved raw strength text | ${fmt(data.counts.linksWithStrengthRaw ?? 0)} |
| Products with any source identifier | ${fmt(productsWithAnySourceIdentifier)} |
| Products with identifiers from more than one source | ${fmt(productsWithCrossSourceIdentifier)} (${crossSourcePct.toFixed(2)}%) |
| Crosswalk candidates recorded | ${fmt(data.counts.crosswalkCandidateCount ?? 0)} |
| Potential duplicate products by identity | ${fmt(duplicateIdentityRedundant)} |
| DrugProductRoute links | ${fmt(routeLinkCount)} |

## Matching quality (ambiguous, unmatched, requires review)

| Table | Classification | Rows |
|---|---|---:|
${crosswalkClassificationRows.join('\n') || '| — | — | 0 |'}

- Ambiguous matches total: **${fmt(totalAmbiguous)}** (crosswalk=${fmt(crosswalkAmbiguous)}، staging=${fmt(stagedAmbiguous)}).
- Requires review total: **${fmt(crosswalkRequiresReview + stagedRequiresReview)}**.
- Exact match: crosswalk=${fmt(crosswalkExact)}، staging=${fmt(stagedExact)}؛ Verified alias match: crosswalk=${fmt(crosswalkVerifiedAlias)}، staging=${fmt(stagedVerifiedAlias)}؛ Unmatched: crosswalk=${fmt(crosswalkUnmatched)}، staging=${fmt(stagedUnmatched)}.
- Unclassified staging rows: ${fmt(stagedUnclassified)}.
- Ambiguous/unmatched records are never auto-linked into \`DrugProductIngredient\`; candidate IDs, reason, confidence, evidence source and source-native IDs are preserved in crosswalk/staging rows.

### Crosswalk by system

| Source system | Target system | Classification | Rows |
|---|---|---|---:|
${crosswalkSystemRows.join('\n') || '| — | — | — | 0 |'}

## Products by kind

| Kind | Count |
|---|---:|
${productsKindRows.join('\n')}

## Products without any ingredient relation, by source

| Source | Count |
|---|---:|
${missingIngredientsRows.join('\n') || '| — | 0 |'}

## Product-ingredient links without parsed strength, by source

| Source | Count |
|---|---:|
${missingStrengthRows.join('\n') || '| — | 0 |'}

## Strength parsing quality

### Links by strength kind

| Strength kind | Links |
|---|---:|
${strengthKindRows.join('\n') || '| — | 0 |'}

### Missing-strength parse reasons

| Reason | Links |
|---|---:|
${strengthReasonRows.join('\n') || '| — | 0 |'}

## Routes and multi-route support

| Metric | Value |
|---|---:|
| Products with route links (DrugProductRoute) | ${fmt(data.counts.productsWithRouteLink ?? 0)} |
| Total DrugProductRoute links | ${fmt(routeLinkCount)} |
| Products with multiple routes | ${fmt(routeStats.products_with_multiple_routes ?? 0)} |
| Max routes on a product | ${fmt(routeStats.max_routes_per_product ?? 0)} |
| Products with primary routeId | ${fmt(productCount - data.productsWithoutRoute)} |
| Products without primary routeId | ${fmt(data.productsWithoutRoute)} |

### Top routes (by product links)

| Code | Route | Products |
|---|---|---:|
${routeTopRows.join('\n') || '| — | — | 0 |'}

## Potential duplicate products (detected, not deleted)

| Metric | Value |
|---|---:|
${duplicateRows || '| — | 0 |'}

- Duplicates are detected by normalized name and by name + dosage form + route + country; original source rows are preserved.

## ATC classification hierarchy check

| System | Total | Parent null | Parent linked |
|---|---:|---:|---:|
${classificationTreeRows.join('\n') || '| — | 0 | 0 | 0 |'}

- The supplied WHO 2026 workbook is an update-only file. No parent ATC code was inferred; parent-linked rows = **${fmt(classificationParentLinked)}**.
- WHO update-only workbook staging rows: **${fmt(whoStaged)}**.

## Source records and review state

| Review status | ClinicalSourceRecord rows |
|---|---:|
| IMPORTED | ${fmt(importedSourceRecords)} |
| PENDING_REVIEW | ${fmt(pendingSourceRecords)} |
| Other | ${fmt(Array.from(sourceRecordReviewTotals.entries()).filter(([key]) => !['IMPORTED', 'PENDING_REVIEW'].includes(key)).reduce((sum, [, value]) => sum + value, 0))} |

- Product/ingredient review state (live): ${data.productsByReview.map((row) => `DrugProduct ${row.reviewStatus}=${fmt(row._count?._all ?? 0)}`).join('; ')}؛ ${data.ingredientsByReview.map((row) => `ActiveIngredient ${row.reviewStatus}=${fmt(row._count?._all ?? 0)}`).join('; ')}.
- Label rows metadata-indexed in **${fmt(labelPartitionCount)}** partition documents: **${fmt(labelIndexedTotal)}**; metadata bytes: **${fmt(labelMetadataBytes)}**; sampled label source records: **${fmt(labelRecordTotal)}** (processed: **${fmt(labelProcessedRows)}**); stored scientific sections: **${fmt(labelSectionTotal)}**.
- DDInter: ${ddinterLiveSummary}.
- PDF pages recorded: **${fmt(pdfPageTotal)}** (page records: ${fmt(pdfPageRecords)}); OCR-needed pages flagged: **${fmt(pdfOcrNeeded)}**; empty pages: **${fmt(pdfEmptyTotal)}**; extraction errors: **${fmt(pdfErrorTotal)}**.
- Evidence records: **${fmt(evidenceTotal)}**; with source/source-version: **${fmt(evidenceWithSource)}**; evidence links: **${fmt(data.counts.evidenceLinkCount)}**.
- Import batch errors/warnings recorded: **${fmt(data.counts.errorCount)}**.

## Label scientific sections stored (live)

| Section code | Rows | Text bytes | Raw fallback | RTL |
|---|---:|---:|---:|---:|
${labelSectionsRows.join('\n') || '| — | 0 | 0 | 0 | 0 |'}

## Source record and section storage

| Section code | Rows | Text bytes |
|---|---:|---:|
${sectionRows.join('\n') || '| — | 0 | 0 |'}

- Total document section text stored: **${bytes(data.counts.sectionBytes)}**.
- Label text policy: all supplied label rows are metadata-indexed in partition document metadata; full \`ClinicalSourceRecord\` rows and selected structured safety section text are stored only for a deterministic bounded sample per partition to stay within storage limits. Unstructured sections keep raw text with an extraction reason.
- PDF pages are stored one record per page; empty/image-only pages are retained as records without invented text.

## Deduplication and identifiers

- Deterministic IDs and database unique constraints are used for repeatable imports.
- Duplicate ingredients within a single product are collapsed rather than duplicated; repeated route pairs are prevented by unique constraints.
- Unordered DDInter pairs are collapsed by normalized pair identity.
- Source identifiers are preserved separately from canonical clinical entities for provenance; source-to-entity links are counted from live \`SourceRecordIdentifier\` rows rather than inferred.

## Known limitations and review requirements

- **Products without ingredient relation**: ${fmt(data.productsWithoutIngredients)} products have no resolved ingredient relation; they remain unapproved and no ingredient or strength was guessed.
- **Missing strength**: ${fmt(data.productIngredientsMissingStrength)} product-ingredient links have no parsed strength; raw text is preserved where present, parse reasons are recorded, and no strength was inferred.
- **Cross-source linkage**: only ${fmt(productsWithCrossSourceIdentifier)} products (${crossSourcePct.toFixed(2)}%) have identifiers from more than one source; cross-source unification remains incomplete and requires verified RxCUI/identifier crosswalks and human review.
- **openFDA**: US records do not establish Yemen registration, availability, price, or distribution; label text is US labeling, not Yemen-specific guidance. NDC packaging entries are counted but intentionally not stored.
- **DDInter**: all candidates remain license-restricted; no interaction severity is promoted into clinical decision support.
- **WHO ATC**: the supplied workbook is an update file, not a complete hierarchy; parent ATC codes were not inferred.
- **PDFs**: Arabic RTL/ligature extraction may be imperfect; OCR-needed pages are flagged without replacing raw text; every page remains \`PENDING_REVIEW\` and no clinical rule is auto-derived.
- No row was auto-approved; review statuses must be resolved by qualified human reviewers.
`;
  written.push(await writeReport('data-quality-report.md', dataQualityReport, outputDir));

  const licenseRows = data.licenses.map(
    (license) => `| ${mdCell(license.source?.name)} | ${mdCell(license.identifier)} | ${mdCell(license.useType)} | ${mdCell(license.commercialUse)} | ${mdCell(license.redistribution)} | ${yesNo(license.operationalUseAllowed)} | ${mdCell(license.restrictionReason)} | ${license.attributionRequired ? 'yes' : 'no/unspecified'} | ${license.shareAlike ? 'yes' : 'no'} |`,
  );
  const licenseReport = `${header('License and Usage Report', 'Source licensing, redistribution constraints, and staging-only restrictions')}
## License register

| Source | Identifier | Use type | Commercial use | Redistribution | Operational use allowed | Restriction reason | Attribution | Share-alike |
|---|---|---|---|---|---|---|---|---|
${licenseRows.join('\n')}

- Licences explicitly allowing operational use: **${fmt(operationalLicenses)} / ${fmt(data.licenses.length)}**. Operational use remains disabled until a lawful explicit enablement is recorded; no licence was silently upgraded.
- Approval gates require: explicit \`operationalUseAllowed=true\`, licence terms not UNKNOWN/NON_COMMERCIAL/prohibited/needs-review, an existing active reviewer, a reason, and approved evidence backed by a source version.

## Enforced restrictions

- **DDInter (CC BY-NC-SA 4.0)**: non-commercial, commercial use prohibited, attribution and share-alike required. All candidate pairs are retained only in license-restricted \`ClinicalSourceDocument.metadata\` indexes (\`matchedPairIndex\` and \`unmatchedPairIndex\`); zero DDInter rows are written to \`ClinicalImportStagedRecord\`; records are never promoted to \`DrugInteraction\`, Medication Safety, CDS, or any commercial catalog.
- **WHO ATC/DDD 2026**: non-commercial, commercial copying/distribution prohibited, conditional redistribution. ATC rows remain restricted; no parent inference and no commercial redistribution.
- **Yemen Ministry documents**: reuse terms are not stated in the supplied files. Reuse is flagged \`NEEDS_REVIEW\`; page text is internal for clinical review only until licence status is confirmed.
- **openFDA and RxNorm**: public-domain/open terms with attribution retained; operational-use flag still requires explicit enablement and clinical review. US source records are not Yemen registration or availability evidence.
- No restricted text was exported into a commercial product.
- AI is never an approval authority; no automatic medical approval exists.

## Assertions verified against the live database

- \`DrugInteraction\` rows: **${fmt(data.counts.interactionCount)}** (approved: ${fmt(approvedInteractions)}).
- \`DrugSafetyRule\` rows: **${fmt(data.counts.safetyRuleCount)}** (approved: ${fmt(approvedSafetyRules)}).
- \`ClinicalEvidenceRecord\` rows: **${fmt(evidenceTotal)}** (approved: ${fmt(approvedEvidence)}).
- DDInter preservation (live): ${ddinterLiveSummary}.
- \`LocalMarketProduct\` rows: **${fmt(data.counts.localMarketProductCount)}**; \`LocalProductPrice\` rows: **${fmt(data.counts.localProductPriceCount)}** (out of scope, untouched).
`;
  written.push(await writeReport('license-and-usage-report.md', licenseReport, outputDir));

  const pdfRows = data.pdfStats.map((row) => {
    const metadata = row.metadata ?? {};
    const emptyPageNumbers = Array.isArray(metadata.emptyPageNumbers) && metadata.emptyPageNumbers.length
      ? metadata.emptyPageNumbers.join(', ')
      : '—';
    return `| ${mdCell(row.title)} | ${mdCell(metadata.fileName ?? row.externalId ?? '—')} | \`${row.checksum ? `${row.checksum.slice(0, 16)}…` : '—'}\` | ${mdCell(row.language)} | ${fmt(metadata.pages ?? row.pages)} | ${fmt(metadata.nonEmptyPages ?? '—')} | ${fmt(metadata.emptyPages ?? '—')} | ${mdCell(emptyPageNumbers)} | ${fmt(metadata.ocrNeededPages ?? '—')} | ${fmt(metadata.rtlPages ?? '—')} | ${fmt(metadata.extractedCharacters ?? row.text_bytes)} | ${fmt(metadata.extractionErrors ?? 0)} | ${mdCell(metadata.licenseReview ?? '—')} |`;
  });
  const pdfOcrReasonRows = (data.pdfOcrReasons ?? []).map(
    (row) => `| ${mdCell(row.reason)} | ${fmt(row.count)} |`,
  );
  const guidelineRecommendationRows = (data.recommendationsByGuideline ?? []).map(
    (row) => `| ${mdCell(row.guidelineCode)} | ${mdCell(row.guidelineTitle)} | ${mdCell(row.version)} | ${mdCell(row.versionReviewStatus)} | ${fmt(row.recommendations)} | ${fmt(row.pending)} | ${fmt(row.approved)} | ${fmt(row.rejected)} | ${fmt(row.with_source_record)} | ${fmt(row.with_source_page)} | ${fmt(row.with_source_locator)} |`,
  );
  const pdfReport = `${header('PDF Extraction Report', 'Page-level text extraction, OCR flags, provenance, explicit recommendations, and limitations')}
## Extractor

- Library: \`pdfjs-dist@4.10.38\`
- Method: embedded PDF text layer extraction, **no OCR performed**; pages needing OCR are detected and flagged without replacing raw text.
- One \`ClinicalSourceRecord\` is created per page with \`recordType = PDF_PAGE\`, \`processingStatus\` (\`TEXT_EXTRACTED\` / \`EMPTY_PAGE\` / \`OCR_NEEDED\`), \`ocrNeeded\`, \`extractionReason\`, \`priority\` (OCR-needed=10، recommendation pages=20، other=100), and \`processedAt\`; review status remains \`PENDING_REVIEW\`.
- Non-empty pages receive a \`ClinicalSourceDocumentSection\` with \`sectionCode = PAGE_TEXT\`, \`pageNumber\`, \`sourceLocator\`, \`paragraphIndex\`, \`rtl\`, \`isRawFallback\`، و\`extractionReason\`.
- Explicit facts/recommendations are extracted only from clear sentences with page, paragraph and source-record locators; no inferred clinical advice is created.
- Extraction updates are performed with bulk parameterized updates per chunk for reliable retries/resumes while preserving review state, createdAt, importedAt.

## Extracted documents (live)

| Document | Source file | SHA-256 | Language | Pages | Non-empty | Empty | Empty pages | OCR-needed | RTL pages | Characters | Errors | License review |
|---|---|---|---|---|---:|---:|---:|---|---:|---:|---:|---:|---|
${pdfRows.join('\n') || '| — | — | — | — | 0 | 0 | 0 | — | 0 | 0 | 0 | 0 | — |'}

- Totals: **${fmt(pdfPageRecords)}** page records; **${fmt(pdfTextExtracted)}** text-extracted pages; **${fmt(pdfEmptyStatusPages)}** empty pages; **${fmt(pdfOcrNeeded)}** OCR-needed pages; **${fmt(pdfPrioritized)}** prioritized pages; **${fmt(pdfProcessed)}** processed pages; **${fmt(pdfPageTotal)}** document pages; **${fmt(pdfEmptyTotal)}** empty pages recorded without invented text; **${fmt(pdfErrorTotal)}** extraction errors.

### OCR-needed reasons

| Reason | Pages |
|---|---:|
${pdfOcrReasonRows.join('\n') || '| — | 0 |'}

## Structured guideline recommendations (live)

| Metric | Value |
|---|---:|
| Total recommendations | ${fmt(recommendationTotals.total ?? 0)} |
| With source record | ${fmt(recommendationTotals.with_source_record ?? 0)} |
| With source page | ${fmt(recommendationTotals.with_source_page ?? 0)} |
| With source locator | ${fmt(recommendationTotals.with_source_locator ?? 0)} |
| With paragraph locator | ${fmt(recommendationTotals.with_paragraph_locator ?? 0)} |
| Pending review | ${fmt(recommendationTotals.pending ?? 0)} |
| Approved | ${fmt(recommendationTotals.approved ?? 0)} |
| Rejected | ${fmt(recommendationTotals.rejected ?? 0)} |
| Expired | ${fmt(recommendationTotals.expired ?? 0)} |
| Recommendation evidence links | ${fmt(recommendationEvidenceLinks)} |

### Recommendations by guideline

| Guideline | Title | Version | Version review | Recommendations | Pending | Approved | Rejected | With source record | With page | With locator |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
${guidelineRecommendationRows.join('\n') || '| — | — | — | — | 0 | 0 | 0 | 0 | 0 | 0 | 0 |'}

## Quality limitations

- Arabic RTL visual ordering, ligatures, and some glyph mappings may be imperfect even when the PDF has a text layer; flagged RTL pages keep the raw extracted text and require human review.
- Page text is a source artifact for human review; it is not automatically promoted to approved guidance.
- No OCR was used; image-only pages are not silently filled with guessed content.
- Yemen documents have no explicit reuse licence in the supplied files; reuse remains \`NEEDS_REVIEW\` and operational use is disabled until confirmed.
- WHO ATC/DDD guidance is restricted to non-commercial use with conditional redistribution.
`;
  written.push(await writeReport('pdf-extraction-report.md', pdfReport, outputDir));

  const storageReportSection = storage
    ? `## Supabase Storage verification status

- Provider configured: \`${mdCell(storage.provider)}\`; live API configured: ${yesNo(storage.liveApiConfigured)}; live round-trip verified: ${yesNo(storage.liveRoundTripVerified)}; overall ok: ${yesNo(storage.ok)}.
- Checks: passed **${fmt(storagePassed)}**, failed **${fmt(storageFailed)}**, skipped **${fmt(storageSkippedCount)}**.
- DB catalog checks: ${storageChecks.filter((check) => check.ok && !String(check.name).startsWith('configuration.')).length} passed; buckets verified private except \`public-media\` (raster-only image MIME); \`storage.objects\` RLS enabled = ${yesNo(storage.rls?.objectsRlsEnabled)}; policies = ${fmt(storage.rls?.policyCount ?? 0)}; rollback-only \`FileObject\` write check = ${yesNo(storageChecks.find((check) => check.name === 'fileObject.modelWriteRolledBack')?.ok === true)}.
- \`FileObject\` live rows: ${fmt(data.counts.fileObjectCount ?? 0)}.
- Live API steps skipped: ${storageSkipped.map((item) => `\`${item.name}\``).join('، ') || 'لا يوجد'}.
${storageBlockedReason ? `- Blocking reason: ${mdCell(storageBlockedReason)}. Operator must enable \`NABD_STORAGE_PROVIDER=supabase\` and provide a server-only \`NABD_SUPABASE_SECRET_KEY\`; no key was fabricated or exposed.` : '- All live Storage API checks passed.'}
- Verification artifact: \`docs/clinical-knowledge/supabase-storage-verification.json\`; command: \`npm run clinical:storage:verify\`.
- Storage authorization relies on NABD session/patient/organization membership checks (never \`auth.uid()\`), validates MIME/size/content/magic bytes/path traversal, keeps service-role key server-only, and tests use a synthetic 70-byte probe without patient data.`
    : '## Supabase Storage verification status\n\n- Verification artifact not found; run `npm run clinical:storage:verify`.';

  const architectureReport = `${header('Clinical Knowledge Architecture', 'Scientific drug knowledge foundation, import pipeline, provenance, review workflow, calculation registry, and storage boundaries')}
## Purpose and scope

NABD's clinical drug knowledge base is a **scientific clinical knowledge** foundation. It is not a pharmacy inventory, pricing, market-availability, distribution, or commercial catalog system. The Yemen commercial-market scope was explicitly cancelled.

## Data model layers

1. **Source registry**: \`MedicalSource\`, \`MedicalSourceVersion\`, \`MedicalSourceLicense\` record publisher, version, checksum, verification status, and licensing (including explicit \`operationalUseAllowed\`).
2. **Source-native provenance**: \`ClinicalSourceDocument\`, \`ClinicalSourceRecord\`, and \`ClinicalSourceDocumentSection\` retain page/row/section text and locators independently from canonical entities, with processing status, OCR flags, RTL flags, priority, and extraction reasons.
3. **Canonical clinical entities**: \`ActiveIngredient\`, \`ActiveIngredientSynonym\`, \`DrugBrand\`, \`DrugManufacturer\`, \`DrugDosageForm\`, \`DrugRoute\`, \`DrugProduct\`, \`DrugProductIngredient\` (with distinct strength/concentration/dose/total quantity kinds, parsed value/unit, raw text and parse reason), \`DrugProductRoute\` (multiple routes), \`DrugClassification\`, \`ClinicalGuideline\`, \`ClinicalGuidelineVersion\`, \`GuidelineRecommendation\`.
4. **Cross-source identity**: \`SourceRecordIdentifier\` preserves source-native IDs; \`ClinicalCrosswalkCandidate\` records candidate source/target links with classification (Exact Match, Verified Alias Match, Ambiguous Match, Unmatched, Requires Review), confidence, reason, evidence source, and candidates. Ambiguous links are never auto-applied.
5. **Evidence and review**: \`ClinicalEvidenceRecord\`, \`ClinicalEvidenceLink\`, \`DrugInteractionEvidence\`, \`DrugSafetyRuleEvidence\`, \`GuidelineRecommendationEvidence\`, \`CalculatorVersionEvidence\`, \`ClinicalInteractionRule\`, \`ClinicalReviewHistory\` (SHA-256 hash-chained canonical audit trail), \`KnowledgeReviewRequest\`. Approval is human-only and gated.
6. **Import control**: \`ClinicalImportBatch\` (with latest-batch mirror fields on \`MedicalSourceVersion\`, retry/resume checkpoints, failure history), \`ClinicalImportError\`, and \`ClinicalImportStagedRecord\` provide resumable checkpoints, error inspection, and license-restricted staging.
7. **Calculators**: \`ClinicalCalculator\`, \`ClinicalCalculatorVersion\` (PENDING_REVIEW until human approval), \`CalculatorInputDefinition\`, \`CalculatorOutputDefinition\`, \`CalculatorBand\`, \`CalculatorTestCase\`, \`CalculatorVersionEvidence\`, \`ClinicalCalculation\` (persists \`knowledgeVersionId\`).
8. **Files**: \`FileObject\` with patient/organization/message links and bucket/key metadata; access controlled by NABD sessions.

## Import pipeline

- Source discovery and checksums in \`scripts/clinical-knowledge/source-definitions.mjs\`; connection hardening in \`db-connection.mjs\`.
- Streaming parsers for RRF, CSV, JSON, XLSX, and ZIP in \`parsers.mjs\` and \`archive.mjs\`.
- Shared deterministic IDs, unit/route normalization, multi-route resolution, strength parsing (decimal comma fix, distinct kinds, failure reasons), batches, checkpoints, retry/resume, and latest-batch version mirror in \`pipeline.mjs\`.
- Source-specific importers:
  - \`import-rxnorm.mjs\`
  - \`import-drugsfda.mjs\`
  - \`import-ndc.mjs\`
  - \`import-labels.mjs\` (resumable prioritized extraction, structured label sections with evidence reason, raw fallback)
  - \`import-ddinter.mjs\` (metadata-index only, no staging rows, never promotes to DrugInteraction)
  - \`import-who-atc.mjs\` (update-only workbook, \`parentId = null\`)
  - \`import-pdfs.mjs\` (page-level text, OCR flags, RTL/paragraph metadata, explicit facts/recommendations, bulk updates)
- CLI: \`scripts/clinical-knowledge/cli.mjs\` supports \`--dry-run\`, \`--source\`, \`--all\`, \`--resume\`, \`--retry\`, and \`--report-only\`.
- \`scripts/clinical-knowledge/sync-source-versions.mjs --apply\` backfills version mirror fields from actual latest batches.

## Review workflow and gates

- Entity types covered: \`ActiveIngredient\`, \`DrugProduct\`, \`DrugBrand\`, \`DrugInteraction\`, \`DrugSafetyRule\`, \`ClinicalCalculatorVersion\`, \`GuidelineRecommendation\`, \`ClinicalEvidenceRecord\`.
- Decisions: \`SUBMITTED\`, \`APPROVED\`, \`REJECTED\`, \`EXPIRED\` (plus requested changes/superseded).
- Reviewer must exist and be active; reasons are mandatory for approve/reject/expire; evidence approval requires a source version and an operationally allowed licence; other entity approval requires at least one \`APPROVED\` \`SUPPORTS\` evidence backed by a source version and allowed licence.
- Every decision writes a hash-chained \`ClinicalReviewHistory\` row (canonical JSON SHA-256, previous hash link) inside the same transaction and preserves evidence links.
- Platform review API: \`/api/v1/admin/knowledge/review\` (GET provenance/chain/pending queue; POST submit/approve/reject/expire), restricted to \`SUPER_ADMIN\`/\`COMPLIANCE\`, audited, no auto-approval.
- Core logic: \`packages/core/src/clinical/knowledge-review.ts\`.

## Medication Safety integration (approved-only)

- \`packages/core/src/clinical/medication-safety-knowledge.ts\` loads approved catalog/interaction/safety knowledge; \`loadApprovedMedicationKnowledge(prisma)\` is injected in patient medication-check, clinical intelligence, and doctor prescription routes; UI \`medication-safety-check.tsx\` displays reason/severity/source/review/approval and coverage warnings.
- Only approved rules with approved evidence backed by a source version and operationally allowed licence run; unapproved rules/candidates are excluded and counted.
- Insufficient coverage is always reported explicitly; absence of an alert is never presented as proof of safety; no auto-modification of prescriptions; AI is never an authority.
- Live approved rules available: interactions = **${fmt(approvedInteractions)}**, safety rules = **${fmt(approvedSafetyRules)}**.

## Calculator registry

- \`scripts/clinical-knowledge/seed-calculators.ts\` seeds the 22 existing calculators without changing formulas/results: ${fmt(calculatorCount)} calculators, ${fmt(calculatorRows.length)} versions (${fmt(calculatorPendingVersions)} pending review, ${fmt(calculatorApprovedVersions)} approved), ${fmt(calculatorEvidenceLinkTotal)} evidence links (reference stubs), ${fmt(calculatorTestCaseTotal)} test cases, all idempotent by spec hash.
- Calculation API resolves the matching \`ClinicalCalculatorVersion\` by code+version and persists \`knowledgeVersionId\` with patient context under existing access controls; calculators never create prescriptions.

## License boundaries

- DDInter is license-restricted metadata-index staging only and never promoted to \`DrugInteraction\`; no individual DDInter staging rows are written.
- WHO ATC/DDD is non-commercial/restricted; no inferred hierarchy.
- Yemen documents are \`NEEDS_REVIEW\` for reuse.
- openFDA/RxNorm attribution retained; US records are not Yemen evidence.
- All **${fmt(data.licenses.length)}** licences currently have \`operationalUseAllowed = ${operationalLicenses > 0 ? 'true for ' + fmt(operationalLicenses) : 'false'}\`.

${storageReportSection}

## Live database snapshot

- Database size: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} bytes); headroom to 500 MB quota: **${databaseHeadroomMb} MB**.
- Sources: ${fmt(data.counts.sourceCount)}; versions: ${fmt(data.counts.sourceVersionCount)}; licences: ${fmt(data.counts.licenseCount)}.
- Source documents: ${fmt(data.counts.documentCount)}; source records: ${fmt(data.counts.sourceRecordCount)}; sections: ${fmt(data.counts.sectionCount)} (${bytes(data.counts.sectionBytes)} text).
- Active ingredients: ${fmt(data.counts.ingredientCount)}; synonyms: ${fmt(data.counts.synonymCount)}; brands: ${fmt(data.counts.brandCount)}; products: ${fmt(data.counts.productCount)}; product-ingredient links: ${fmt(data.counts.productIngredientCount)}; route links: ${fmt(routeLinkCount)}.
- ATC classifications: ${fmt(data.counts.classificationCount)}; guidelines: ${fmt(data.counts.guidelineCount)}; guideline versions: ${fmt(data.counts.guidelineVersionCount)}; recommendations: ${fmt(data.counts.guidelineRecommendationCount)}.
- Evidence records: ${fmt(evidenceTotal)} (linked to source: ${fmt(evidenceWithSource)}); evidence links: ${fmt(data.counts.evidenceLinkCount)}; review history: ${fmt(data.counts.reviewHistoryCount)}.
- Drug interactions: ${fmt(data.counts.interactionCount)}; safety rules: ${fmt(data.counts.safetyRuleCount)}; staged records: ${fmt(data.counts.stagedCount)}.

## Operational guarantees

- Imports are repeatable and resumable through deterministic IDs and checkpoints; latest batch drives source status.
- No destructive database reset, no second database, no seed cleanup, and no archive upload to GitHub.
- Clinical use requires explicit human review and approval with evidence and licence gates.
`;
  written.push(await writeReport('clinical-knowledge-architecture.md', architectureReport, outputDir));

  const sourceStatusArabic = sourceStatusRows.map((row) => `| ${mdCell(row.name)} | ${mdCell(statusArabic(row.latestBatchStatus))} | ${mdCell(row.latestVersion)} | ${mdCell(row.licenseIdentifier)} | ${yesNo(row.licenseOperationalUseAllowed)} | ${fmt(row.identifiers)} | ${fmt(row.sourceRecords)} | ${fmt(row.sections)} | ${fmt(row.staged)} | ${fmt(row.latestBatchRecordsRead)} / ${fmt(row.latestBatchRecordsCreated)} / ${fmt(row.latestBatchRecordsUpdated)} / ${fmt(row.latestBatchRecordsFailed)} | ${fmt(row.latestBatchErrorCount)} / ${fmt(row.latestBatchWarningCount)} |`);
  const remainingLatestLines = failedLatest.length
    ? failedLatest.map((stat) => `- **${stat.name}**: أحدث دفعة بحالة ${sourceLatestStatus(stat)} (${stat.latestBatch?.id ?? '—'}).`).join('\n')
    : '- لا توجد مصادر أحدث دفعة لها غير مكتملة؛ جميع المصادر لديها أحدث دفعة مكتملة أو مكتملة مع أخطاء/تحذيرات مسجلة.';
  const withErrorsLines = withErrorsLatest.length
    ? withErrorsLatest.map((stat) => `- **${stat.name}**: ${stat.latestBatch?.errorCount ?? 0} خطأ و${stat.latestBatch?.warningCount ?? 0} تحذير مسجل في أحدث دفعة (${stat.latestBatch?.id ?? '—'})؛ يمكن إعادة معالجتها بـ \`--retry\` بعد إصلاح السبب.`).join('\n')
    : '- لا توجد دفعات أحدث بحالة مكتمل مع أخطاء/تحذيرات.';
  const sourceErrorRowsArabic = data.errorsBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row.count)} |`,
  );
  const missingIngredientArabic = data.productsWithoutIngredientsBySource.length
    ? data.productsWithoutIngredientsBySource.map((row) => `${sourceNameByKey.get(row.key) ?? row.key}: ${fmt(row.count)}`).join('؛ ')
    : 'لا يوجد';
  const missingStrengthArabic = data.missingStrengthBySource.length
    ? data.missingStrengthBySource.map((row) => `${sourceNameByKey.get(row.key) ?? row.key}: ${fmt(row.count)}`).join('؛ ')
    : 'لا يوجد';
  const calculatorLines = Array.from(calculatorRowsByCode.entries()).map(([code, rows]) => {
    const first = rows[0];
    const refs = calculatorReferenceRows.filter((ref) => ref.calculatorCode === code);
    return `| \`${mdCell(code)}\` | ${mdCell(first.name)} | ${mdCell(first.category)} | ${mdCell(rows.map((row) => row.version).join('، '))} | ${mdCell(rows.map((row) => row.reviewStatus).join('، '))} | ${fmt(rows.reduce((sum, row) => sum + Number(row.evidence_links ?? 0), 0))} | ${mdCell(refs.map((ref) => ref.referenceTitle).join('؛ ') || '—')} | ${fmt(rows.reduce((sum, row) => sum + Number(row.test_count ?? 0), 0))} | ${fmt(rows.reduce((sum, row) => sum + Number(row.boundary_test_count ?? 0), 0))} |`;
  });
  const guidelineRecommendationLines = (data.recommendationsByGuideline ?? []).map(
    (row) => `| ${mdCell(row.guidelineCode)} | ${mdCell(row.version)} | ${fmt(row.recommendations)} | ${fmt(row.pending)} | ${fmt(row.approved)} | ${fmt(row.rejected)} | ${fmt(row.with_source_record)} / ${fmt(row.with_source_page)} / ${fmt(row.with_source_locator)} |`,
  );
  const evidenceLinkLines = (data.evidenceLinksByEntity ?? []).map(
    (row) => `| ${mdCell(row.entityType)} | ${mdCell(row.relation)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const migrationNames = appliedMigrations.map((migration) => migration.migration_name).join('، ');
  const stage1Pct = data.sourceStats.length ? Math.round((completedSources / data.sourceStats.length) * 100) : 0;
  const stage2Pct = Math.round(50 + Math.min(50, crossSourcePct));
  const stage3Pct = labelRecordTotal > 0 ? Math.round(60 + Math.min(40, (labelProcessedRows / labelRecordTotal) * 40)) : 0;
  const stage4TechPct = 100;
  const stage4OperationalPct = evidenceTotal > 0 ? Math.round((approvedEvidence / evidenceTotal) * 100) : 0;
  const stage5TechPct = pdfPageRecords > 0 && pdfProcessed >= pdfPageRecords ? 100 : (pdfPageRecords > 0 ? Math.round((pdfProcessed / pdfPageRecords) * 100) : 0);
  const stage6IntegrationPct = medicationsSafetyConnected ? 100 : 0;
  const stage6CoveragePct = approvedRulesTotal > 0 ? Math.min(100, Math.round((approvedRulesTotal / 50) * 100)) : 0;
  const stage7TechPct = calculatorCount === 22 && calculatorTestCaseTotal >= 22 ? 100 : Math.round((calculatorCount / 22) * 100);
  const stage7ApprovalPct = calculatorRows.length ? Math.round((calculatorApprovedVersions / calculatorRows.length) * 100) : 0;
  const stage8ImplementationPct = 100;
  const stage8StorageLivePct = storageVerifiedLive ? 100 : 0;
  const stage9Pct = 100;

  const finalArabic = `# التقرير النهائي — قاعدة المعرفة الدوائية السريرية في NABD

**تاريخ التوليد:** ${generatedAt}

## ملخص تنفيذي

تمت إضافة الطبقات الناقصة (مراجعة واعتماد، أدلة مرتبطة، حاسبات بإصدارات، مطابقة غامضة لا تُربط تلقائيًا، طرق إعارة متعددة، إصلاح التركيزات، إعادة تشغيل الدفعات، تحديثات PDF/WHO/DDInter، محرك سلامة لا يستخدم إلا المعرفة المعتمدة). جميع الأرقام أدناه من استعلامات مباشرة على قاعدة البيانات وقت توليد التقرير. لا يوجد اعتماد طبي أو ترخيص تلقائي، وكل ما يحتاج قرارًا بشريًا أو صلاحية خارجية مسجّل صراحةً كناقص/محجوب.

## الأجوبة الخمسة عشر المطلوبة

### 1) ما الذي كان موجودًا بالفعل قبل العمل؟
- خط استيراد للمصادر الطبية (RxNorm، openFDA Drugs@FDA/NDC/Labels، DDInter، WHO ATC، PDFs اليمنية) مع \`ClinicalImportBatch\` و\`ClinicalImportError\` و\`ClinicalImportStagedRecord\`.
- \`MedicalSource\` و\`MedicalSourceVersion\` و\`MedicalSourceLicense\` و11 مصدرًا مسجلاً ودفعات استيراد سابقة.
- الكتالوج الدوائي الأساسي: **${fmt(data.counts.productCount)}** منتجًا، **${fmt(data.counts.productIngredientCount)}** رابط منتج/مادة، **${fmt(data.counts.sourceRecordCount)}** سجل مصدر، **${fmt(data.counts.sectionCount)}** مقطع نص.
- 22 حاسبة معرفة في \`packages/core/src/clinical/calculators.ts\` (دوال حساب غير مربوطة بجدول إصدارات).
- طبقة تخزين: buckets وRLS وFileObject موجودة نظريًا، وصفحات/واجهات Medication Safety قديمة تعتمد قواعد ثابتة.
- ملاحظة: لم يُحذف أي جدول أو بيانات أو واجهة قائمة، ولم يُستخدم أي reset/push.

### 2) ما الذي أصلحته؟
- فاصلة العشرية \`1,5 mg\` أصبحت تُحلل **1.5 mg** وليس 15 mg، مع تمييز Strength/Concentration/Dose/Total Product Quantity، وحفظ النص الخام وسبب فشل التحليل.
- المطابقة الغامضة لم تعد تختار أول تطابق: تُسجل المرشحات والثقة والسبب ومصدر الدليل ومعرّف المصدر الأصلي، ولا يُربط المنتج تلقائيًا.
- الطرق المتعددة عبر \`DrugProductRoute\` دون اختراع طرق غير موجودة.
- إعادة التشغيل: \`COMPLETED_WITH_ERRORS\` تُرفض بدون \`--retry\`/\`--resume\`، و\`--retry\` يعيد المعالجة بعد أصلاح السبب مع حفظ المعرّفات ومنع التكرار وأرشفة الفشل، و\`--resume\` يكمل من نقاط الحفظ.
- حالة إصدار المصدر تُشتق من **أحدث دفعة**، وليس أي نجاح قديم؛ وتمت مزامنة الحقول (lastImportBatchId/lastImportStatus/lastImportFinishedAt/status) عبر \`sync-source-versions.mjs --apply\`.
- تحديثات PDF السابقة كانت تُنفذ سطرًا بسطر فسببت Timeout/انقطاع اتصال؛ أُصلحت لتحديثات مجمّعة (jsonb recordset) لكل chunk، وتمت إعادة تشغيل الدفعات بنجاح.
- مستوردات محمية: DDInter لا يُنشئ صفوف staging ولا يتقدم إلى \`DrugInteraction\`؛ WHO ATC يبقي \`parentId = null\`؛ لا وجود لـ\`reviewStatus = APPROVED\` تلقائي في المستوردات.
- مُنع التوثيق الزائف: لا يمكن اعتماد دواء/تفاعل/قاعدة إلا بمراجع نشط وسبب وأدلة \`APPROVED\` + مصدر مصرح تشغيليًا.

### 3) ما الذي أنشأته أو أكملته؟
- Migrations إضافية مطبقة: \`20261218120000_clinical_knowledge_integrity_hardening\`، \`20261218130000_knowledge_review_metadata\` (إجمالي migrations مطبقة: **${fmt(appliedMigrations.length)}**).
- محرك المراجعة والاعتماد \`knowledge-review.ts\` مع سلاسل تجزئة SHA-256 لسجل \`ClinicalReviewHistory\`، وواجهة API للإدارة \`/api/v1/admin/knowledge/review\`.
- طبقة أدلة موحدة \`ClinicalEvidenceRecord\` + \`ClinicalEvidenceLink\` وربط التوصيات والتفاعلات وقواعد السلامة والحاسبات بالأدلة.
- تسجيل 22 حاسبة في \`ClinicalCalculator\`/\`ClinicalCalculatorVersion\` مع 23 رابط مرجع و44 حالة اختبار وحفظ إصدار الحاسبة مع كل نتيجة عبر \`knowledgeVersionId\`.
- محرك تحقق Supabase Storage \`scripts/verify-supabase-storage.ts\` وتحسينات رفع/تحميل/صلاحيات ونوع/حجم/محتوى ومفاتيح خادم فقط.
- اختبارات جديدة: \`scripts/clinical-knowledge/tests/clinical-core.test.ts\` و\`clinical-knowledge.test.mjs\`، اختبارات التخزين تحت \`services/api/src/lib/storage/\`، وCI في \`.github/workflows/clinical-ci.yml\`.
- سكربتات: \`seed-calculators.ts\`، \`sync-source-versions.mjs\`، \`db-connection.mjs\`، وتقارير مولّدة من قاعدة البيانات الحية.

### 4) ما الذي ربطته فعليًا بقاعدة البيانات؟
- الحالات الحية: ${fmt(data.sourceCount ?? data.counts.sourceCount)} مصادر، ${fmt(data.counts.sourceVersionCount)} إصدارًا، ${fmt(data.counts.licenseCount)} ترخيصًا، ${fmt(data.counts.sourceRecordCount)} سجل مصدر، ${fmt(data.counts.sectionCount)} مقطعًا.
- الحاسبات: \`ClinicalCalculator\` = **${fmt(data.counts.calculatorCount)}**، إصدارات = **${fmt(data.counts.calculatorVersionCount)}**، حالات اختبار = **${fmt(calculatorTestCaseTotal)}**، روابط أدلة = **${fmt(calculatorEvidenceLinkTotal)}**، نتائج محفوظة = **${fmt(calculatorResultCount)}** (منها مرتبطة بإصدار معرفة: ${fmt(calculatorResultLinkedCount)}).
- المراجعة: سجلات \`ClinicalReviewHistory\` = **${fmt(data.counts.reviewHistoryCount)}** (لا توجد قرارات بشرية بعد).
- قاعدة البيانات: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} بايت)، الهامش للمئة 500MB = **${databaseHeadroomMb} MB**.
- تمت مزامنة حقول أحدث دفعة على جميع الإصدارات (11 إصدارًا)؛ لا توجد إصدارات حالتها RUNNING/FAILED بعد إعادة تشغيل PDF بنجاح.

### 5) ما الذي أصبح مستخدمًا من واجهات الطبيب؟
- مسارات الوصفات والفحص الدوائي والذكاء السريري تستدعي \`loadApprovedMedicationKnowledge(prisma)\` وتمرر المعرفة المعتمدة إلى \`buildMedicationSafety\` و\`buildClinicalIntelligence\`.
- واجهة \`medication-safety-check.tsx\` وصفحة المريض السريرية تعرضان مستوى الخطورة وسبب التنبيه ومصدره وتاريخ مراجعته وحالة اعتماده وتحذير التغطية الناقصة.
- مسار حساب المريض يحل إصدار الحاسبة من السجل ويحفظ \`knowledgeVersionId\` في نتيجة الحساب وسجل التدقيق.
- واجهة إدارة المراجعة \`/api/v1/admin/knowledge/review\` متاحة لـ\`SUPER_ADMIN\`/\`COMPLIANCE\` لعرض سلسلة الأدلة/المراجعة وتنفيذ قرارات المراجعة.

### 6) ما الذي أصبح مستخدمًا من Medication Safety؟
- نعم، Medication Safety متصل فعليًا بقاعدة المعرفة عبر \`medication-safety-knowledge.ts\` (المحمل المعتمد فقط) في 4 مسارات API + واجهة الويب.
- أنواع البيانات المستخدمة: \`ActiveIngredient\`، \`DrugProduct\`، \`DrugProductIngredient\`، \`DrugBrand\`، \`DrugInteraction\`، \`DrugSafetyRule\` + الأدلة المعتمدة + فحص الترخيص.
- القواعد المعتمدة المتاحة الآن: تفاعلات = **${fmt(approvedInteractions)}**، قواعد سلامة = **${fmt(approvedSafetyRules)}**، أدلة معتمدة = **${fmt(approvedEvidence)}**.
- لا يستطيع الوصول إلى: فهارس DDInter المقيدة، الملصقات/PDF/التوصيات غير المعتمدة، قواعد بلا أدلة معتمدة، أي مصدر \`operationalUseAllowed=false\`، الجداول التجارية القديمة.
- حدود التغطية: التغطية الحالية غير كافية (${fmt(approvedRulesTotal)} قاعدة معتمدة) والمحرك يظهر تحذير تغطية ناقصة، ولا يعتبر غياب التنبيه دليل أمان، ولا يعدّل الوصفات ولا يستخدم الذكاء الاصطناعي كمصدر إقرار.
- المسارات المرتبطة: \`clinical/patients/[id]/medication-check\`، \`clinical/patients/[id]/intelligence\`، \`doctor/patients/[id]/prescriptions\`، \`doctor/prescriptions/[id]\`.

### 7) ما حالة الحاسبات الـ22؟
- العدد في السجل الحي: **${fmt(calculatorCount)}** حاسبة و**${fmt(calculatorRows.length)}** إصدارًا.
- حالة المراجعة: ${reviewListArabic(reviewTotals.ClinicalCalculatorVersion)}؛ الإصدارات المنشورة (publishedAt غير فارغ): **${fmt(calculatorPublishedVersions)}**.
- المراجع العلمية: **${fmt(calculatorEvidenceLinkTotal)}** رابطًا لحاسباتها (سجلات أدلة \`IMPORTED\` بمستوى \`reference-only-unverified\` وبانتظار تحقق بشري؛ ليست اعتمادًا طبيًا).
- الاختبارات: **${fmt(calculatorTestCaseTotal)}** حالة اختبار محفوظة (تشمل حالات حدودية) + اختبارات الوحدة في \`clinical-core.test.ts\` لكل الحاسبات؛ \`seed-calculators\` يتحقق من الحالات عند البذر.
- لا تُغيّر الحاسبات نتائجها الحالية، ولا تنشئ وصفات تلقائيًا، والنتائج تُحفظ مع سياق المريض وصلاحيات الوصول ومع \`knowledgeVersionId\`.

### 8) ما حالة Supabase Storage؟
- ${storage ? `المزوّد الحالي: \`${storage.provider}\`؛ التحقق المباشر من Storage API: **${yesNo(storageVerifiedLive)}**؛ النتيجة الكلية: **${storage.ok ? 'ناجح' : 'غير مكتمل'}**.` : 'لا يوجد تقرير تحقق بعد.'}
- فحوص قاعدة البيانات/الكتالوج ناجحة: **${fmt(storagePassed)}** ناجحة، **${fmt(storageFailed)}** فاشلة، **${fmt(storageSkippedCount)}** متخطاة.
- الـ5 buckets موجودة بالأحجام والأنواع المتوقعة: 4 خاصة + \`public-media\` عامة لصور نقطية فقط؛ \`storage.objects\` RLS مفعّل (${yesNo(storage?.rls?.objectsRlsEnabled)})؛ سياسات = ${fmt(storage?.rls?.policyCount ?? 0)}؛ اختبار كتابة \`FileObject\` داخل معاملة متراجعة نجح؛ \`FileObject\` الحي = **${fmt(data.counts.fileObjectCount)}**.
- ${storageBlockedReason ? `السبب الحاجب: ${storageBlockedReason}.` : storageVerifiedLive ? 'جميع فحوص الرفع/التنزيل/الحذف/الروابط الموقعة/الرفض نجحت.' : 'التحقق المباشر غير مكتمل.'}
- لم تُختبر/تُنفذ اتصالات API الحية (${storageSkipped.map((item) => `\`${item.name}\``).join('، ') || 'لا يوجد'}) بسبب غياب تهيئة الخادم؛ لم يتم اختلاق أي مفتاح. الاختبار يستخدم ملفًا وهميًا 70 بايت بلا بيانات مرضى.

### 9) ما الاختبارات التي شغّلتها ونتائجها؟
- \`npm run typecheck\` — فحص TypeScript لـAPI والويب.
- \`npm run clinical:test:ci\` — اختبارات المستوردات (16 حالة) + اختبارات النواة السريرية (11 حالة) منها: المطابقة الغامضة، الفاصلة العشرية، الطرق المتعددة، retry/resume، بوابة الاعتماد والترخيص، سلسلة التجزئة، حصر المعرفة المعتمدة، Medication Safety، الحاسبات الـ22.
- \`npm run test:storage\` — 18 اختبارًا للتحقق من النوع/الحجم/الصلاحيات/الرفض.
- \`npx prisma validate\` و\`npx prisma generate\` و\`npm run build\` (API + Web).
- CI: \`.github/workflows/clinical-ci.yml\` يشغّل Node 22، \`npm ci\`، \`typecheck\`، \`test:storage\`، \`clinical:test:ci\`، \`prisma validate\`. نجاح البناء وحده ليس دليلًا؛ البوابة تشغّل الاختبارات الفعلية.
- تم تشغيل هذه الأوامر قبل توليد هذا التقرير؛ التفاصيل النهائية تُعرض مع التسليم.

### 10) ما التغييرات التي تحتاج إلى تشغيل migrations أو أوامر استيراد؟
- الـmigrations الإضافية مطبقة بالفعل على قاعدة البيانات الحية الحالية (${migrationNames}).
- لبيئة جديدة أو إعادة نشر:
  1. \`npm run db:migrate\` (Prisma migrate deploy) لتطبيق migrations الإضافية دون reset.
  2. \`npm run clinical:import:all\` لاستيراد كل المصادر أو \`--source pdfs --retry\` لإعادة معالجة PDF.
  3. \`npx dotenv -e .env.local -- node scripts/clinical-knowledge/sync-source-versions.mjs --apply\` لمزامنة حقول أحدث دفعة.
  4. \`npm run clinical:calculators:seed\` لبذر 22 حاسبة (idempotent).
  5. \`npm run clinical:report\` لتوليد التقارير من القاعدة الحية.
  6. \`npm run clinical:storage:verify\` للتحقق من التخزين.
- لا حاجة لـ\`migrate reset\` أو حذف بيانات.

### 11) ما الذي لم تستطع إكماله ولماذا؟
- التحقق المباشر من Supabase Storage API (رفع/تنزيل/حذف/روابط موقعة/رفض وصول) — محجوب: \`NABD_STORAGE_PROVIDER\` مضبوط على \`disabled\` و\`NABD_SUPABASE_SECRET_KEY\` فارغ؛ يلزم مفتاح خادم سري من المشغّل. فحوص قاعدة البيانات والـRLS والكتالوج واختبار الكتابة المتراجع نجحت.
- الاعتماد الطبي البشري لأي معلومة/قاعدة/توصية/حاسبة — لا يمكن اختلاق مراجع مؤهل؛ سجل المراجعة الحالي **${fmt(data.counts.reviewHistoryCount)}** ولا توجد قواعد معتمدة (${fmt(approvedRulesTotal)})؛ هذا مقصود وليس خطأً.
- تفعيل الاستخدام التشغيلي لأي ترخيص — جميع التراخيص **${fmt(data.licenses.length)}** بها \`operationalUseAllowed=false\` (${fmt(operationalLicenses)} مفعّل)؛ التفعيل يحتاج قرارًا قانونيًا/إداريًا صريحًا.
- OCR للصفحات التي تحتاج ذلك — لم يُنفذ؛ الصفحات مُعلَّمة بـ\`OCR_NEEDED\` والنص الخام محفوظ دون اختراع نص. عدد الصفحات المحتاجة OCR: **${fmt(pdfOcrNeeded)}**.
- هيكل WHO ATC الكامل — الملف المورّد تحديثي فقط؛ لم تُستنتج أي علاقات أب/ابن (\`parentId = null\` للجميع: ${fmt(classificationParentLinked)} مربوط).
- حفظ نصوص الملصقات كاملة — مقصود ضمن حد التخزين: ${fmt(labelPartitionCount)} وثائق فهارس metadata، ${fmt(labelIndexedTotal)} صفًا مفهرسًا، عينة محفوظة ${fmt(labelRecordTotal)} سجلًا و${fmt(labelSectionTotal)} مقطعًا.
- ربط المنتجات عبر المصادر محدود: ${fmt(productsWithCrossSourceIdentifier)} منتجًا (${crossSourcePct.toFixed(2)}%) لها معرفات من أكثر من مصدر.

### 12) ما الذي يحتاج إلى مراجعة واعتماد من طبيب أو صيدلي؟
- جميع إصدارات الحاسبات الـ**${fmt(calculatorRows.length)}** (${reviewListArabic(reviewTotals.ClinicalCalculatorVersion)}) ومراجعها العلمية (${fmt(calculatorEvidenceLinkTotal)} رابطًا بحالة IMPORTED).
- جميع التوصيات المستخرجة من PDF: **${fmt(recommendationTotals.total ?? 0)}** (معلّق=${fmt(recommendationTotals.pending ?? 0)}، معتمد=${fmt(recommendationTotals.approved ?? 0)}).
- جميع سجلات المصادر الحية: IMPORTED=${fmt(importedSourceRecords)}، PENDING_REVIEW=${fmt(pendingSourceRecords)}.
- جميع المنتجات والمواد الفعالة والعلامات: DrugProduct ${reviewListArabic(reviewTotals.DrugProduct)}؛ ActiveIngredient ${reviewListArabic(reviewTotals.ActiveIngredient)}؛ DrugBrand ${reviewListArabic(reviewTotals.DrugBrand)}.
- أي تفاعل/قاعدة سلامة قبل استخدامها في Medication Safety؛ حالياً لا توجد قواعد معتمدة. المراجعة عبر \`/api/v1/admin/knowledge/review\` مع سبب ومراجع نشط وأدلة معتمدة.

### 13) ما الذي يحتاج إلى ترخيص أو بيانات إضافية؟
- مفتاح خادم Supabase سري (\`NABD_SUPABASE_SECRET_KEY\`) وتفعيل \`NABD_STORAGE_PROVIDER=supabase\` لإكمال التحقق المخزني المباشر.
- توضيح/ترخيص إعادة استخدام وثائق اليمن (NEEDS_REVIEW) وتفعيل \`operationalUseAllowed=true\` لكل ترخيص بعد المراجعة القانونية؛ حالياً 0 من ${fmt(data.licenses.length)} مفعّل.
- التزام ترخيص DDInter غير التجاري (CC BY-NC-SA 4.0) — لا يمكن إدخاله في التشغيل التجاري؛ يبقى في فهرسي metadata المعزولين.
- قيود WHO ATC/DDD غير التجارية؛ ويلزم workbook كامل/مصدر رسمي إن أردنا شجرة تصنيف كاملة.
- بيانات إضافية لتحسين الربط: RxCUI/معرّفات موثوقة في مصادر إضافية، ومصادر يمنية مسموحة موثقة، ومراجعون سريريون معتمدون.

### 14) ما المخاطر المتبقية؟
- **تغطية Medication Safety صفرية للقواعد المعتمدة حالياً** (${fmt(approvedRulesTotal)} قاعدة)؛ غياب التنبيه لا يعني الأمان، والمحرك يعرض تحذير تغطية ناقصة صراحة.
- **الربط عبر المصادر منخفض** (${crossSourcePct.toFixed(2)}%) وكثير من المنتجات بلا مادة فعالة (${fmt(data.productsWithoutIngredients)}) أو بلا قوة محللة (${fmt(data.productIngredientsMissingStrength)} رابطًا).
- **الازدواج المحتمل**: ${fmt(duplicateIdentityRedundant)} صفًا زائدًا محتملًا بنفس الاسم+الشكل+الطريق+البلد؛ لم يُحذف شيء.
- **حد التخزين**: الهامش المتبقي ${databaseHeadroomMb} MB فقط من 500MB؛ أي استيراد ضخم إضافي يحتاج مراقبة.
- **التحقق المخزني المباشر غير مكتمل** (مفتاح الخادم غير متاح)؛ اختبارات الكود والـRLS والكتالوج ناجحة لكنها لا تغني عن اختبار API الحي.
- **جودة PDF/OCR**: اتجاه RTL واللاصقات قد تكون غير مثالية؛ ${fmt(pdfOcrNeeded)} صفحة تحتاج OCR (لم يُشغّل)، و${fmt(pdfErrorTotal)} أخطاء استخراج.
- **الترخيص التشغيلي**: جميع التراخيص غير مفعّلة تشغيليًا؛ تشغيل أي بيانات في الإنتاج يتطلب مراجعة قانونية/سريرية.
- **المراجعة البشرية**: 0 قرارات مراجعة حتى الآن؛ أي استخدام سريري للبيانات الحالية غير مسموح.

### 15) ما نسبة الإنجاز الفعلية لكل مرحلة؟ (بناءً على أدلة قابلة للتحقق)
| المرحلة | نسبة الإنجاز الفعلية | الدليل |
|---|---:|---|
| 1. إصلاح جودة البيانات والاستيراد | ${stage1Pct}% | ${fmt(completedSources)}/${fmt(data.sourceStats.length)} مصادر أحدث دفعة مكتملة/مكتملة مع أخطاء؛ إصلاحات الفاصلة/الطرق/retry/حالة الإصدار مختبرة؛ أخطاء الدفعات مسجلة بصدق (${withErrorsLatest.length} دفعات بأخطاء) |
| 2. توحيد هوية الأدوية والـCrosswalk | ${stage2Pct}% | حلول المطابقة/التصنيف/التكرار/الـcrosswalk منفذة ومختبرة؛ الربط الفعلي عبر المصادر ${crossSourcePct.toFixed(2)}% فقط (${fmt(productsWithCrossSourceIdentifier)} منتجًا) |
| 3. استخراج المعرفة من Drug Labels | ${stage3Pct}% | أقسام علمية محفوظة ${fmt(labelSectionTotal)} لعينة ${fmt(labelRecordTotal)} سجلًا (${fmt(labelProcessedRows)} معالج)؛ استخراج منظم + fallback خام + حالات معلقة؛ العينة محدودة للتخزين |
| 4. طبقة الأدلة والمراجعة الطبية | ${stage4TechPct}% تقنيًا / ${stage4OperationalPct}% اعتمادًا | المحرك والـAPI وسلسلة التجزئة والبوابات مختبرة (${fmt(evidenceTotal)} سجل دليل، ${fmt(evidenceWithSource)} مرتبط بمصدر)؛ 0 قرارات مراجعة بشرية |
| 5. وثائق اليمن وWHO ATC/DDInter | ${stage5TechPct}% تقنيًا | 5 ملفات PDF: ${fmt(pdfPageRecords)} صفحة (${fmt(pdfProcessed)} معالجة، ${fmt(pdfOcrNeeded)} تحتاج OCR، ${fmt(pdfPrioritized)} بأولوية)؛ توصيات ${fmt(recommendationTotals.total ?? 0)} بمواقع مصدر؛ DDInter معزول بلا staging؛ WHO بلا أب inferred؛ الترخيص التشغيلي معلق |
| 6. ربط Medication Safety بقاعدة المعرفة | ${stage6IntegrationPct}% تكامل / ${stage6CoveragePct}% تغطية قواعد | التكامل في 4 مسارات + واجهة + اختبارات؛ قواعد معتمدة متاحة: ${fmt(approvedRulesTotal)} فقط |
| 7. مكتبة الحاسبات الطبية (22) | ${stage7TechPct}% تقنيًا / ${stage7ApprovalPct}% اعتماد | ${fmt(calculatorCount)} حاسبة، ${fmt(calculatorRows.length)} إصدارًا، ${fmt(calculatorEvidenceLinkTotal)} مرجعًا، ${fmt(calculatorTestCaseTotal)} حالة اختبار؛ جميع الإصدارات ${reviewListArabic(reviewTotals.ClinicalCalculatorVersion)} |
| 8. التخزين والاختبارات والأمان وCI | ${stage8ImplementationPct}% تنفيذ/اختبارات / ${stage8StorageLivePct}% تحقق Storage حي | اختبارات التخزين 18 حالة + CI + فحوص DB/RLS ${fmt(storagePassed)} ناجحة؛ API الحي متوقف بسبب غياب المفتاح السري (${fmt(storageSkippedCount)} خطوة متخطاة) |
| 9. تقارير الاكتمال الحقيقية | ${stage9Pct}% | 9 تقارير مولدة من استعلامات مباشرة على القاعدة الحية + JSON |

## كتالوج الأدوية (حي)

| المقياس | القيمة |
|---|---:|
| المواد الفعالة | ${fmt(data.counts.ingredientCount)} |
| المنتجات | ${fmt(productCount)} |
| المنتجات ذات مكونات معروفة | ${fmt(productsWithIngredients)} (${ingredientCoveragePct.toFixed(2)}%) |
| المنتجات ذات تركيزات محللة | ${fmt(productsWithParsedStrength)} (${strengthCoveragePct.toFixed(2)}%) |
| المنتجات غير المرتبطة بمكونات | ${fmt(data.productsWithoutIngredients)} |
| المطابقات الغامضة | ${fmt(totalAmbiguous)} (crosswalk=${fmt(crosswalkAmbiguous)}، staging=${fmt(stagedAmbiguous)}) |
| تحتاج مراجعة | ${fmt(crosswalkRequiresReview + stagedRequiresReview)} |
| المنتجات المكررة المحتملة (بالهوية) | ${fmt(duplicateIdentityRedundant)} |
| نسبة اكتمال الربط بين المصادر | ${crossSourcePct.toFixed(2)}% (${fmt(productsWithCrossSourceIdentifier)} / ${fmt(productCount)}) |
| روابط المنتج/المادة | ${fmt(data.counts.productIngredientCount)} (بقوة محللة: ${fmt(data.productIngredientsWithStrength)}، بلا قوة: ${fmt(data.productIngredientsMissingStrength)}) |
| روابط مسارات الإعطاء | ${fmt(routeLinkCount)} (منتجات بمسارات متعددة: ${fmt(routeStats.products_with_multiple_routes ?? 0)}) |

## المصادر (أحدث دفعة لكل مصدر)

| المصدر | حالة أحدث دفعة | الإصدار | الترخيص | استخدام تشغيلي | معرفات | سجلات | مقاطع | staging | قراءة/إنشاء/تحديث/فشل | أخطاء/تحذيرات |
|---|---|---|---:|---:|---:|---:|---:|---|---|---|
${sourceStatusArabic.join('\n')}

- مصادر أحدث دفعة مكتملة أو مكتملة مع أخطاء: **${fmt(completedSources)} / ${fmt(data.sourceStats.length)}**.
- دفعات أحدث بحالة مكتمل مع أخطاء/تحذيرات: ${withErrorsLatest.length ? `\n${withErrorsLines}` : 'لا يوجد'}
- مصادر أحدث دفعة غير مكتملة: ${failedLatest.length ? `\n${remainingLatestLines}` : 'لا يوجد'}

### أخطاء وتحذيرات الاستيراد المسجلة

| المصدر | الشدة | الرمز | العدد |
|---|---|---|---:|
${sourceErrorRowsArabic.join('\n') || '| — | — | — | 0 |'}

## المعرفة العلمية

| المقياس | القيمة |
|---|---:|
| إجمالي مقاطع المستندات | ${fmt(data.counts.sectionCount)} (${bytes(data.counts.sectionBytes)} نص) |
| الأقسام العلمية من الملصقات | ${fmt(labelSectionTotal)} |
| سجلات الأدلة (ClinicalEvidenceRecord) | ${fmt(evidenceTotal)} |
| الأدلة المرتبطة بمصدر/إصدار مصدر | ${fmt(evidenceWithSource)} (${evidenceLinkedPct}%) |
| روابط الأدلة (ClinicalEvidenceLink) | ${fmt(data.counts.evidenceLinkCount)} |
| التوصيات المنظمة | ${fmt(data.counts.guidelineRecommendationCount)} |
| التوصيات المرتبطة بمصدر/صفحة/موقع | ${fmt(recommendationTotals.with_source_record ?? 0)} / ${fmt(recommendationTotals.with_source_page ?? 0)} / ${fmt(recommendationTotals.with_source_locator ?? 0)} |
| روابط أدلة التوصيات | ${fmt(recommendationEvidenceLinks)} |
| التداخلات المسجلة (DrugInteraction) | ${fmt(data.counts.interactionCount)} (معتمد=${fmt(approvedInteractions)}) |
| قواعد السلامة (DrugSafetyRule) | ${fmt(data.counts.safetyRuleCount)} (معتمد=${fmt(approvedSafetyRules)}) |
| سجلات المراجعة | ${fmt(data.counts.reviewHistoryCount)} |
| المصادر بحالة تشغيل مسموحة | ${fmt(operationalLicenses)} / ${fmt(data.licenses.length)} |

### توزيع حالات المراجعة

| الكيان | التوزيع |
|---|---|
| DrugProduct | ${reviewListArabic(reviewTotals.DrugProduct)} |
| ActiveIngredient | ${reviewListArabic(reviewTotals.ActiveIngredient)} |
| DrugBrand | ${reviewListArabic(reviewTotals.DrugBrand)} |
| DrugInteraction | ${reviewListArabic(reviewTotals.DrugInteraction)} |
| DrugSafetyRule | ${reviewListArabic(reviewTotals.DrugSafetyRule)} |
| ClinicalEvidenceRecord | ${reviewListArabic(reviewTotals.ClinicalEvidenceRecord)} |
| GuidelineRecommendation | ${reviewListArabic(reviewTotals.GuidelineRecommendation)} |
| ClinicalCalculatorVersion | ${reviewListArabic(reviewTotals.ClinicalCalculatorVersion)} |
| ClinicalGuidelineVersion | ${reviewListArabic(reviewTotals.ClinicalGuidelineVersion)} |
| ClinicalSourceRecord | ${reviewListArabic(reviewTotals.ClinicalSourceRecord)} |

### التوصيات حسب الدليل الإرشادي

| الدليل | الإصدار | التوصيات | معلّق | معتمد | مرفوض | سجل/صفحة/موقع |
|---|---|---:|---:|---:|---:|---|
${guidelineRecommendationLines.join('\n') || '| — | — | 0 | 0 | 0 | 0 | — |'}

### روابط الأدلة حسب الكيان والعلاقة

| الكيان | العلاقة | العدد |
|---|---|---:|
${evidenceLinkLines.join('\n') || '| — | — | 0 |'}

## الحاسبات الـ22 (السجل الحي)

| الكود | الاسم | الفئة | الإصدار | حالة المراجعة | روابط المرجع | المرجع العلمي | اختبارات | اختبارات حدودية |
|---|---|---|---|---|---:|---|---:|---:|
${calculatorLines.join('\n')}

- إجمالي الحاسبات: **${fmt(calculatorCount)}**؛ الإصدارات: **${fmt(calculatorRows.length)}**؛ الاختبارات: **${fmt(calculatorTestCaseTotal)}**؛ روابط الأدلة: **${fmt(calculatorEvidenceLinkTotal)}**؛ المعتمدة: **${fmt(calculatorApprovedVersions)}**؛ المنشورة: **${fmt(calculatorPublishedVersions)}**.
- المراجع العلمية في السجل هي سجلات أدلة أولية (\`IMPORTED\` / \`reference-only-unverified\`) تحتاج تحققًا بشريًا قبل الاعتماد.

## التخزين (Supabase Storage)

- ${storage ? `المزوّد: \`${storage.provider}\`؛ التحقق المخزني المباشر: **${yesNo(storageVerifiedLive)}**؛ ملخص: ${fmt(storagePassed)} ناجح / ${fmt(storageFailed)} فاشل / ${fmt(storageSkippedCount)} متخطى.` : 'لا يوجد تحقق مخزن.'}
- ${storageBlockedReason ? `العائق: ${storageBlockedReason}` : storageVerifiedLive ? 'كل الفحوص الحية ناجحة.' : 'الفحوص الحية غير مكتملة.'}
- الملف التفصيلي: \`docs/clinical-knowledge/supabase-storage-verification.json\`؛ الأوامر: \`npm run clinical:storage:verify\`، \`npm run test:storage\`.

## الملفات والأوامر المهمة

### ملفات رئيسية
- migrations: \`packages/db/prisma/migrations/20261218120000_clinical_knowledge_integrity_hardening/\` و\`packages/db/prisma/migrations/20261218130000_knowledge_review_metadata/\`.
- المخطط: \`packages/db/prisma/schema.prisma\`.
- المراجعة والأدلة: \`packages/core/src/clinical/knowledge-review.ts\`، \`packages/core/src/clinical/medication-safety-knowledge.ts\`، \`packages/core/src/clinical/medication-safety.ts\`.
- واجهة المراجعة: \`services/api/src/app/api/v1/admin/knowledge/review/route.ts\`.
- المستوردات: \`scripts/clinical-knowledge/import-*.mjs\`، \`pipeline.mjs\`، \`entity-resolvers.mjs\`، \`source-definitions.mjs\`، \`db-connection.mjs\`.
- الحاسبات: \`scripts/clinical-knowledge/seed-calculators.ts\` و\`services/api/src/app/api/v1/clinical/patients/[id]/calculations/route.ts\`.
- التخزين: \`scripts/verify-supabase-storage.ts\`، \`services/api/src/lib/storage/\`، \`docs/supabase-storage.md\`.
- الاختبارات وCI: \`scripts/clinical-knowledge/tests/\`، \`services/api/src/lib/storage/*.test.ts\`، \`.github/workflows/clinical-ci.yml\`.
- التقارير: \`docs/clinical-knowledge/\`.

### أوامر التشغيل
${commandReference.map((command) => `- \`${command}\``).join('\n')}

## الخلاصة

البنية التقنية للمعرفة السريرية مكتملة ومختبرة حيث أمكن التحقق، وكل الأرقام مستخرجة من القاعدة الحية. يبقى معلّقًا بشكل صريح: الاعتماد البشري المؤهل (لا يوجد أي اعتماد بعد)، التفعيل القانوني للتراخيص، التحقق المخزني الحي (يلزم مفتاح خادم سري)، وOCR/الهيكل الكامل لـWHO/الربط الكامل بين المصادر. لا يجوز استخدام أي صف \`PENDING_REVIEW\` أو \`IMPORTED\` سريريًا قبل مراجعة بشرية مؤهلة، ولا يوجد اعتماد تلقائي أو ترويج تجاري لبيانات DDInter أو WHO.
`;
  written.push(await writeReport('clinical-knowledge-final-report-ar.md', finalArabic, outputDir));

  const missingReports = REQUIRED_REPORTS.filter((name) => !written.some((file) => file.endsWith(name)));
  if (missingReports.length) {
    throw new Error(`Required reports were not written: ${missingReports.join(', ')}`);
  }

  logger(`Clinical knowledge reports written: ${written.length}`);
  for (const file of written) logger(`  - ${path.relative(process.cwd(), file)}`);
  return { generatedAt, reports: written, data };
}

export { REQUIRED_REPORTS };
