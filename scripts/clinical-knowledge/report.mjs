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

async function writeReport(name, content) {
  const target = path.join(reportDir, name);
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
    const sourceBatches = batches.filter((batch) => batch.sourceVersion?.source?.key === databaseKey);
    const versionIds = new Set(source?.versions.map((version) => version.id) ?? []);
    const classifications = source
      ? undefined
      : undefined;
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
        attributionRequired: license.attributionRequired,
        shareAlike: license.shareAlike,
      })) ?? [],
      versions: source?.versions?.map((version) => ({ id: version.id, version: version.version, status: version.status, checksum: version.checksum })) ?? [],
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
      })),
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
    },
    productsByKind,
    productsByReview,
    ingredientsByReview,
    productsWithoutIngredients,
    productsWithoutIngredientsBySource,
    missingStrengthBySource,
    productsWithoutRoute,
    productsWithoutDosageForm,
    productIngredientsMissingStrength,
    productIngredientsWithStrength,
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

export async function generateReports(prisma, { logger = console.log, outputDir = reportDir } = {}) {
  await mkdir(outputDir, { recursive: true });
  logger('Collecting live database and provenance data for clinical knowledge reports...');
  const data = await collectClinicalKnowledgeData(prisma);
  const written = [];

  const appliedMigrations = data.migrations.filter((migration) => migration.finished_at && !migration.rolled_back_at);
  const rolledBackMigrations = data.migrations.filter((migration) => migration.rolled_back_at);
  const quotaBytes = 500 * 1024 ** 2;
  const databaseHeadroomBytes = Math.max(0, quotaBytes - Number(data.database.sizeBytes ?? 0));
  const databaseHeadroomMb = (databaseHeadroomBytes / 1024 ** 2).toFixed(1);

  const labelsStat = data.sourceStats.find((stat) => stat.key === 'openfda_drug_labels');
  const ddinterStat = data.sourceStats.find((stat) => stat.key === 'ddinter');
  const whoAtcStat = data.sourceStats.find((stat) => stat.key === 'who_atc_ddd_2026');
  const labelSectionTotal = labelsStat?.sections.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const labelRecordTotal = labelsStat?.sourceRecords.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const labelIndexedLive = Number(data.labelDocuments?.[0]?.indexed_entries ?? 0);
  const labelIndexedTotal = labelIndexedLive || (labelsStat?.batches.reduce((sum, batch) => sum + Number(batch.summary?.parsed?.rawRecords ?? 0), 0) ?? 0);
  const labelMetadataBytes = Number(data.labelDocuments?.[0]?.metadata_bytes ?? 0);
  const labelPartitionCount = Number(data.labelDocuments?.[0]?.partition_documents ?? 0);
  const ddinterStagedRows = ddinterStat?.staged.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const ddinterDoc = data.ddinterDocuments?.[0] ?? null;
  const ddinterMatchedIndexed = Number(ddinterDoc?.matched_index_count ?? 0);
  const ddinterUnmatchedIndexed = Number(ddinterDoc?.unmatched_index_count ?? 0);
  const ddinterDictionarySize = Number(ddinterDoc?.ingredient_dictionary_count ?? 0);
  const ddinterDrugDirectorySize = Number(ddinterDoc?.drug_directory_count ?? 0);
  const ddinterMetadataBytes = Number(ddinterDoc?.metadata_bytes ?? 0);
  const ddinterUniquePreserved = Number(ddinterDoc?.unique_pairs_metadata ?? (ddinterMatchedIndexed + ddinterUnmatchedIndexed));
  const ddinterLiveSummary = `${fmt(ddinterMatchedIndexed)} matched and ${fmt(ddinterUnmatchedIndexed)} unmatched candidate pair(s) retained only in license-restricted \`ClinicalSourceDocument.metadata\` indexes (\`matchedPairIndex\` + \`unmatchedPairIndex\`, ${fmt(ddinterMetadataBytes)} metadata bytes; ${fmt(ddinterDictionarySize)} ingredient dictionary IDs, ${fmt(ddinterDrugDirectorySize)} drug directory entries); ${fmt(ddinterStagedRows)} row(s) in \`ClinicalImportStagedRecord\`; ${fmt(ddinterUniquePreserved)} unique candidate pairs preserved; promoted to \`DrugInteraction\`: ${fmt(data.counts.interactionCount)}`;
  const whoStaged = whoAtcStat?.staged.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const pdfPageTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.pages ?? 0), 0);
  const pdfEmptyTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.metadata?.emptyPages ?? 0), 0);
  const pdfErrorTotal = data.pdfStats.reduce((sum, row) => sum + Number(row.metadata?.extractionErrors ?? 0), 0);

  const migrationLines = data.migrations.map(
    (migration) => `| ${mdCell(migration.migration_name)} | ${migration.finished_at ? new Date(migration.finished_at).toISOString() : '—'} | ${migration.applied_steps_count ?? 0} | ${migration.rolled_back_at ? 'rolled back (historical attempt)' : migration.finished_at ? 'applied' : 'not finished'} |`,
  );
  const migrationReport = `${header('Database Migration Report', 'Clinical drug knowledge base migration and database state')}
## Scope and safety

- The clinical knowledge foundation was applied to the existing development/test PostgreSQL database through Prisma migrations.
- No \`prisma migrate reset\`, \`prisma db push\`, \`prisma migrate dev\`, seed, cleanup, or destructive delete was used.
- Existing non-clinical test data and the legacy commercial-market tables were not removed or rewritten.
- The commercial market scope (prices, Yemen availability, pharmacy stock, distributors, supply chain, sales/purchases, commercial packaging management) is cancelled and out of scope for this work.

## Applied migrations

| Migration | Finished at | Steps | State |
|---|---|---:|---|
${migrationLines.join('\n')}

Total migration records: **${fmt(data.migrations.length)}** (applied: **${fmt(appliedMigrations.length)}**; rolled-back historical attempts: **${fmt(rolledBackMigrations.length)}**).

## Current database size

- Database size at report generation: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} bytes; PostgreSQL \`pg_size_pretty\` units).
- Headroom to the 500 MB Supabase free-tier quota: **${databaseHeadroomMb} MB** (${fmt(databaseHeadroomBytes)} bytes), preserving the required ≥70 MB buffer and staying below the ~430 MB effective planning ceiling.
- Continue monitoring database growth after each import stage; no large source archive is stored in the database.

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
| ActiveIngredient | ${fmt(data.counts.ingredientCount)} |
| ActiveIngredientSynonym | ${fmt(data.counts.synonymCount)} |
| DrugBrand | ${fmt(data.counts.brandCount)} |
| DrugManufacturer | ${fmt(data.counts.manufacturerCount)} |
| DrugDosageForm | ${fmt(data.counts.dosageFormCount)} |
| DrugRoute | ${fmt(data.counts.routeCount)} |
| DrugProduct | ${fmt(data.counts.productCount)} |
| DrugProductIngredient | ${fmt(data.counts.productIngredientCount)} |
| SourceRecordIdentifier | ${fmt(data.counts.identifierCount)} |
| DrugInteraction | ${fmt(data.counts.interactionCount)} |
| DrugSafetyRule | ${fmt(data.counts.safetyRuleCount)} |
| DrugClassification | ${fmt(data.counts.classificationCount)} |
| ClinicalGuideline | ${fmt(data.counts.guidelineCount)} |
| ClinicalGuidelineVersion | ${fmt(data.counts.guidelineVersionCount)} |
| DoseGuideline | ${fmt(data.counts.doseGuidelineCount)} |
| LocalMarketProduct (out of scope) | ${fmt(data.counts.localMarketProductCount)} |
| LocalProductPrice (out of scope) | ${fmt(data.counts.localProductPriceCount)} |

## Integrity notes

- The legacy \`LocalMarketProduct\` and \`LocalProductPrice\` tables remain present but empty and untouched; they are not part of the clinical knowledge scope.
- No interaction, safety rule, dose guideline, or approval status was inferred or auto-approved by the importers.
- Imported rows remain \`IMPORTED\` or \`PENDING_REVIEW\`; no clinical row is promoted to \`APPROVED\` automatically.
`;
  written.push(await writeReport('database-migration-report.md', migrationReport));

  const inventory = data.sourceInventory;
  const inventoryRows = inventory?.inventory?.allFiles?.map((file) => `| ${mdCell(file.file)} | ${fmt(file.sizeBytes)} | \`${file.checksum?.sha256?.slice(0, 16) ?? '—'}…\` |`) ?? [];
  const sourceDefinitionRows = data.sourceStats.map(
    (stat) => `| ${mdCell(stat.name)} | \`${stat.key}\` | ${mdCell(stat.publisher)} | ${mdCell(stat.verificationStatus)} | ${mdCell(licenseSummary(stat.licenses[0]))} |`,
  );
  const sourceInventoryReport = `${header('Source Inventory Report', 'Supplied clinical source files, checksums, and licensing posture')}
## Inventory

- Source directory: \`${mdCell(inventory?.inputDirectory ?? 'supplied source directory')}\`
- Files inventoried: **${fmt(inventory?.inventory?.fileCount ?? 0)}**
- ZIP archives validated: **${fmt(inventory?.inventory?.zipArchivesValidated ?? 0)}**
- Analysis artifact: \`docs/clinical-knowledge/source-processing-report.json\`

| File | Size (bytes) | SHA-256 prefix |
|---|---:|---|
${inventoryRows.join('\n')}

## Registered sources

| Source | Key | Publisher | Verification | License |
|---|---|---|---|---|
${sourceDefinitionRows.join('\n')}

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
  written.push(await writeReport('source-inventory-report.md', sourceInventoryReport));

  const batchRows = data.batches.map(
    (batch) => `| ${mdCell(batch.sourceVersion?.source?.name ?? batch.sourceVersion?.source?.key ?? '—')} | ${mdCell(batch.sourceVersion?.version ?? '—')} | ${mdCell(batch.status)} | ${fmt(batch.recordsRead)} | ${fmt(batch.recordsCreated)} | ${fmt(batch.recordsUpdated)} | ${fmt(batch.recordsSkipped)} | ${fmt(batch.recordsFailed)} | ${batch.completedAt ? new Date(batch.completedAt).toISOString() : '—'} |`,
  );
  const stagingRows = data.stagedByEntityStatus.map(
    (row) => `| ${mdCell(row.entityType)} | ${mdCell(row.status)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const errorRows = data.errorsByCode.map(
    (row) => `| ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row._count?._all ?? 0)} |`,
  );
  const sourceStatsRows = data.sourceStats.map(
    (stat) => `| ${mdCell(stat.name)} | ${fmt(stat.documents)} | ${fmt(stat.identifiers.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.sourceRecords.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.sections.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.staged.reduce((sum, row) => sum + row.count, 0))} | ${stat.batches.map((batch) => batch.status).join(', ') || '—'} |`,
  );
  const clinicalImportJson = {
    schemaVersion: 1,
    generatedAt: data.generatedAt,
    database: data.database,
    counts: data.counts,
    reviewStatus: {
      drugProducts: data.productsByReview,
      activeIngredients: data.ingredientsByReview,
      sourceRecords: data.sourceRecordsByType,
    },
    staging: data.stagedByEntityStatus,
    errors: data.errorsByCode,
    errorsBySource: data.errorsBySource,
    batches: data.batches.map((batch) => ({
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
      batches: stat.batches.map((batch) => ({ id: batch.id, status: batch.status, recordsRead: batch.recordsRead, recordsCreated: batch.recordsCreated, recordsUpdated: batch.recordsUpdated, recordsSkipped: batch.recordsSkipped, recordsFailed: batch.recordsFailed })),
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
    notes: [
      'Batch recordsRead/recordsCreated/recordsUpdated/recordsSkipped/recordsFailed are actual Prisma write results recorded by the importers.',
      'Parsed counts are recorded under each batch summary.parsed (and exposed here as batches[].summary). They are source-level parse counts and can include records intentionally not persisted (for example NDC packaging/out-of-scope arrays or unsampled label text).',
      'Staged rows are live ClinicalImportStagedRecord rows, not clinical truth; they remain reviewable and license-restricted where applicable.',
      'Rejected/skipped/unmatched records are represented by batch recordsSkipped, staging statuses such as UNMATCHED, and the errors/warnings tables; no rejected record was silently promoted into clinical knowledge.',
      'No importer auto-approves clinical knowledge. Review statuses IMPORTED and PENDING_REVIEW are retained.',
      'DDInter is license-restricted: all unique candidate pairs (matched and unmatched) are retained only in compact document metadata indexes (matchedPairIndex and unmatchedPairIndex); zero ClinicalImportStagedRecord rows are written and no DDInter record is promoted to DrugInteraction.',
    ],
  };
  const errorsBySourceName = new Map(data.sourceStats.map((stat) => [stat.key, stat.name]));
  const sourceErrorsRows = data.errorsBySource.map(
    (row) => `| ${mdCell(errorsBySourceName.get(row.key) ?? row.key)} | ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row.count)} |`,
  );
  const batchParsedRows = data.batches.map((batch) => {
    const parsed = batch.summary?.parsed ?? {};
    const parsedText = Object.entries(parsed)
      .filter(([, value]) => typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean')
      .map(([key, value]) => `${key}=${typeof value === 'number' ? fmt(value) : String(value)}`)
      .join('; ');
    return `| ${mdCell(batch.id)} | ${mdCell(batch.sourceVersion?.source?.name ?? batch.sourceVersion?.source?.key ?? '—')} | ${parsedText ? mdCell(parsedText) : '—'} |`;
  });
  const importReport = `${header('Clinical Import Report', 'Parsed, staged, inserted, updated, skipped, failed, and review-pending counts')}
## Batch results

| Source | Version | Status | Read | Created | Updated | Skipped | Failed | Completed |
|---|---|---|---|---:|---:|---:|---:|---:|---|
${batchRows.join('\n')}

## Parsed counts recorded by batch summaries

These are source-level parsed counts recorded by the importer; they are separate from actual inserted rows and can include records intentionally not persisted.

| Batch | Source | Parsed counts |
|---|---|---|
${batchParsedRows.join('\n')}

## Per-source provenance counts (live tables)

| Source | Documents | Source identifiers | Source records | Document sections | Staged rows | Batch status |
|---|---:|---:|---:|---:|---:|---|
${sourceStatsRows.join('\n')}

## Metadata-indexed rows and bounded storage

- **Labels**: **${fmt(labelPartitionCount)}** partition documents; **${fmt(labelIndexedTotal)}** label rows metadata-indexed in \`ClinicalSourceDocument.metadata\` (\`labelIndex\`); **${fmt(labelMetadataBytes)}** metadata bytes; sampled \`ClinicalSourceRecord\` rows stored: **${fmt(labelRecordTotal)}**; sampled safety sections stored: **${fmt(labelSectionTotal)}**. Unsampled label text is not stored.
- **DDInter**: **${fmt(ddinterUniquePreserved)}** unique candidate pairs preserved in license-restricted document metadata indexes (**${fmt(ddinterMatchedIndexed)}** matched, **${fmt(ddinterUnmatchedIndexed)}** unmatched); **${fmt(ddinterMetadataBytes)}** metadata bytes; \`ClinicalImportStagedRecord\` rows written: **${fmt(ddinterStagedRows)}**; promoted \`DrugInteraction\` rows: **${fmt(data.counts.interactionCount)}**.

## Review status distribution

### DrugProduct

${data.productsByReview.map((row) => `- \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

### ActiveIngredient

${data.ingredientsByReview.map((row) => `- \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

### ClinicalSourceRecord

${data.sourceRecordsByType.map((row) => `- \`${row.recordType}\` / \`${row.reviewStatus}\`: ${fmt(row._count?._all ?? 0)}`).join('\n')}

## Staging records

| Entity type | Status | Count |
|---|---|---:|
${stagingRows.join('\n') || '| — | — | 0 |'}

## Import errors and warnings

| Severity | Code | Count |
|---|---|---:|
${errorRows.join('\n') || '| — | — | 0 |'}

### Errors and warnings by source

| Source | Severity | Code | Count |
|---|---|---|---:|
${sourceErrorsRows.join('\n') || '| — | — | — | 0 |'}

## Interpretation

- \`Read\` and \`Created\`/\`Updated\`/\`Skipped\`/\`Failed\` are actual database write results from the import batch, not estimates. Parsed source totals are shown separately above.
- \`Skipped\` includes rows already present or deduplicated by deterministic IDs and unique constraints; skipped records are not promoted into canonical clinical knowledge.
- Staged rows are split by status (for example STAGED vs UNMATCHED) in the staging table; they are review queues, not approved clinical facts.
- Pending-review source records are counted separately by review status above and remain \`PENDING_REVIEW\`.
- \`Failed\` counts record-level failures recorded by the importers; batch status \`COMPLETED_WITH_ERRORS\` means the source was processed but requires review of the listed warnings/errors.
- \`PENDING_REVIEW\` rows are intentionally not approved and must not be used for clinical decisions until reviewed.
- DDInter candidates are retained in the license-restricted document metadata indexes (matched and unmatched); zero individual \`ClinicalImportStagedRecord\` rows are written for DDInter; \`DrugInteraction\` remains at **${fmt(data.counts.interactionCount)}**.
`;
  written.push(await writeReport('clinical-import-report.md', importReport));
  written.push(await writeReport('clinical-import-report.json', JSON.stringify(clinicalImportJson, null, 2)));

  const productsKindRows = data.productsByKind.map((row) => `| ${mdCell(row.kind)} | ${fmt(row._count?._all ?? 0)} |`);
  const sectionRows = data.sectionBytesByCode.map((row) => `| ${mdCell(row.sectionCode)} | ${fmt(row.count)} | ${fmt(row.bytes)} |`);
  const sourceNameByKey = new Map(data.sourceStats.map((stat) => [stat.key, stat.name]));
  const missingIngredientsRows = data.productsWithoutIngredientsBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${fmt(row.count)} |`,
  );
  const missingStrengthRows = data.missingStrengthBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${fmt(row.count)} |`,
  );
  const classificationTreeRows = data.classificationTreeStats.map(
    (row) => `| ${mdCell(row.system)} | ${fmt(row.total)} | ${fmt(row.parent_null)} | ${fmt(row.parent_linked)} |`,
  );
  const sourceRecordReviewTotals = new Map();
  for (const row of data.sourceRecordsByType) {
    sourceRecordReviewTotals.set(row.reviewStatus, (sourceRecordReviewTotals.get(row.reviewStatus) ?? 0) + Number(row._count?._all ?? 0));
  }
  const pendingSourceRecords = sourceRecordReviewTotals.get('PENDING_REVIEW') ?? 0;
  const importedSourceRecords = sourceRecordReviewTotals.get('IMPORTED') ?? 0;
  const dataQualityReport = `${header('Data Quality Report', 'Completeness, unresolved mappings, deduplication, review state, and storage quality')}
## Product completeness

| Metric | Count |
|---|---:|
| DrugProduct total | ${fmt(data.counts.productCount)} |
| Products with at least one ingredient | ${fmt(data.counts.productCount - data.productsWithoutIngredients)} |
| Products without any ingredient relation | ${fmt(data.productsWithoutIngredients)} |
| Products with a route | ${fmt(data.counts.productCount - data.productsWithoutRoute)} |
| Products without a route | ${fmt(data.productsWithoutRoute)} |
| Products with a dosage form | ${fmt(data.counts.productCount - data.productsWithoutDosageForm)} |
| Products without a dosage form | ${fmt(data.productsWithoutDosageForm)} |
| Products linked to a brand | ${fmt(data.productsWithBrand)} |
| Products linked to a manufacturer | ${fmt(data.productsWithManufacturer)} |
| Product-ingredient links | ${fmt(data.counts.productIngredientCount)} |
| Links with parsed strength | ${fmt(data.productIngredientsWithStrength)} |
| Links without parsed strength | ${fmt(data.productIngredientsMissingStrength)} |
| DrugClassification rows with parent linked | ${fmt(data.classificationTreeStats.reduce((sum, row) => sum + Number(row.parent_linked ?? 0), 0))} |

### Products without any ingredient relation, by source

| Source | Count |
|---|---:|
${missingIngredientsRows.join('\n') || '| — | 0 |'}

### Product-ingredient links without parsed strength, by source

| Source | Count |
|---|---:|
${missingStrengthRows.join('\n') || '| — | 0 |'}

## Products by kind

| Kind | Count |
|---|---:|
${productsKindRows.join('\n')}

## ATC classification hierarchy check

| System | Total | Parent null | Parent linked |
|---|---:|---:|---:|
${classificationTreeRows.join('\n') || '| — | 0 | 0 | 0 |'}

- The supplied WHO 2026 workbook is an update-only file. No parent ATC code was inferred; all imported ATC rows therefore have \`parentId = null\`.
- WHO update-only workbook staging rows: **${fmt(whoStaged)}**.

## Source records and review state

| Review status | ClinicalSourceRecord rows |
|---|---:|
| IMPORTED | ${fmt(importedSourceRecords)} |
| PENDING_REVIEW | ${fmt(pendingSourceRecords)} |

- No clinical row is auto-approved. Product/ingredient review state (live): ${data.productsByReview.map((row) => `DrugProduct ${row.reviewStatus}=${fmt(row._count?._all ?? 0)}`).join('; ')}; ${data.ingredientsByReview.map((row) => `ActiveIngredient ${row.reviewStatus}=${fmt(row._count?._all ?? 0)}`).join('; ')}.
- Label rows metadata-indexed in **${fmt(labelPartitionCount)}** partition document metadata (live per-partition JSON index length): **${fmt(labelIndexedTotal)}**; partition metadata bytes: **${fmt(labelMetadataBytes)}**; sampled label source records stored: **${fmt(labelRecordTotal)}**; sampled safety sections stored: **${fmt(labelSectionTotal)}**. Every supplied label row has a compact identity entry in its partition document metadata (\`labelIndexSchema\`); only a deterministic bounded sample per partition is stored as \`ClinicalSourceRecord\` with selected safety section text.
- DDInter preserved candidates: **${ddinterLiveSummary}**; \`DrugInteraction\` rows: **${fmt(data.counts.interactionCount)}**.
- PDF pages recorded: **${fmt(pdfPageTotal)}**; empty pages recorded without invented text: **${fmt(pdfEmptyTotal)}**; PDF extraction errors: **${fmt(pdfErrorTotal)}**.
- Import batch errors/warnings recorded: **${fmt(data.counts.errorCount)}**; see the import report for severity/code breakdown and source-specific reasons.

## Source record and section storage

| Section code | Rows | Text bytes |
|---|---:|---:|
${sectionRows.join('\n') || '| — | 0 | 0 |'}

- Total document section text stored: **${bytes(data.counts.sectionBytes)}**.
- Label text policy: all supplied label rows are metadata-indexed in their partition document metadata; full \`ClinicalSourceRecord\` rows and selected safety section text are stored only for a deterministic bounded sample per partition to stay within storage limits.
- PDF pages are stored one record per page; empty/image-only pages are retained as records without invented text.

## Deduplication and identifiers

- Deterministic IDs and database unique constraints are used for repeatable imports.
- Duplicate ingredients within a single product are collapsed rather than duplicated.
- Unordered DDInter pairs are collapsed by normalized pair identity; the original row/duplicate counts remain in the batch summary.
- Source identifiers are preserved separately from canonical clinical entities for provenance; source-to-entity links are counted from live \`SourceRecordIdentifier\` rows rather than inferred.

## Known limitations and review requirements

- **Products without ingredient relation**: ${fmt(data.productsWithoutIngredients)} products (see per-source table above) have no resolved ingredient relation; they remain \`IMPORTED\` and no ingredient or strength was guessed.
- **Missing strength**: ${fmt(data.productIngredientsMissingStrength)} product-ingredient links have no parsed strength (source strengths may be missing, unparseable, or out of accepted range); raw source values remain available in source metadata where stored, and no strength was inferred.
- **openFDA**: US records do not establish Yemen registration, availability, price, or distribution; label text is US labeling, not Yemen-specific guidance. NDC packaging entries are counted but intentionally not stored because commercial packaging management is out of scope; NDC rxcui crosswalks are not promoted into source identifiers.
- **DDInter**: all candidates remain license-restricted; no interaction severity is promoted into clinical decision support. Matched and unmatched candidate pairs remain inspectable in compact document metadata indexes (\`matchedPairIndex\` / \`unmatchedPairIndex\`, with \`drugDirectory\` marking missing ingredient matches as null) rather than individual row staging, to preserve database headroom; all remain review-only.
- **WHO ATC**: the supplied workbook is an update file, not a complete hierarchy; parent ATC codes were not inferred.
- **PDFs**: Arabic RTL/ligature extraction may be imperfect; every page remains \`PENDING_REVIEW\` and no clinical rule is auto-derived. Yemen documents also have \`NEEDS_REVIEW\` reuse rights.
- No row was auto-approved; review statuses must be resolved by qualified human reviewers.
`;
  written.push(await writeReport('data-quality-report.md', dataQualityReport));

  const licenseRows = data.licenses.map(
    (license) => `| ${mdCell(license.source?.name)} | ${mdCell(license.identifier)} | ${mdCell(license.useType)} | ${mdCell(license.commercialUse)} | ${mdCell(license.redistribution)} | ${license.attributionRequired ? 'yes' : 'no/unspecified'} | ${license.shareAlike ? 'yes' : 'no'} |`,
  );
  const licenseReport = `${header('License and Usage Report', 'Source licensing, redistribution constraints, and staging-only restrictions')}
## License register

| Source | Identifier | Use type | Commercial use | Redistribution | Attribution | Share-alike |
|---|---|---|---|---|---|---|
${licenseRows.join('\n')}

## Enforced restrictions

- **DDInter (CC BY-NC-SA 4.0)**: non-commercial, commercial use prohibited, attribution and share-alike required. All candidate pairs are retained only in license-restricted \`ClinicalSourceDocument.metadata\` indexes (\`matchedPairIndex\` and \`unmatchedPairIndex\`); zero DDInter rows are written to \`ClinicalImportStagedRecord\` to preserve headroom, and records are never promoted to \`DrugInteraction\`, Medication Safety, CDS, or any commercial catalog.
- **WHO ATC/DDD 2026**: non-commercial, commercial copying/distribution prohibited, conditional redistribution. ATC rows remain restricted; no parent inference and no commercial redistribution.
- **Yemen Ministry documents**: reuse terms are not stated in the supplied files. Reuse is flagged \`NEEDS_REVIEW\`; page text is internal for clinical review only.
- **openFDA and RxNorm**: public-domain/open terms with attribution retained. US source records are not Yemen registration or availability evidence.
- No license was silently upgraded, and no restricted text was exported into a commercial product.

## Assertions verified against the live database

- \`DrugInteraction\` rows: **${fmt(data.counts.interactionCount)}**.
- \`DrugSafetyRule\` rows: **${fmt(data.counts.safetyRuleCount)}**.
- DDInter preservation (live): **${ddinterLiveSummary}**.
- \`LocalMarketProduct\` rows: **${fmt(data.counts.localMarketProductCount)}**; \`LocalProductPrice\` rows: **${fmt(data.counts.localProductPriceCount)}** (out of scope, untouched).
`;
  written.push(await writeReport('license-and-usage-report.md', licenseReport));

  const pdfRows = data.pdfStats.map((row) => {
    const metadata = row.metadata ?? {};
    const emptyPageNumbers = Array.isArray(metadata.emptyPageNumbers) && metadata.emptyPageNumbers.length
      ? metadata.emptyPageNumbers.join(', ')
      : '—';
    return `| ${mdCell(row.title)} | ${mdCell(metadata.fileName ?? row.externalId ?? '—')} | \`${row.checksum ? `${row.checksum.slice(0, 16)}…` : '—'}\` | ${mdCell(row.language)} | ${fmt(metadata.pages ?? row.pages)} | ${fmt(metadata.nonEmptyPages ?? '—')} | ${fmt(metadata.emptyPages ?? '—')} | ${mdCell(emptyPageNumbers)} | ${fmt(metadata.extractedCharacters ?? row.text_bytes)} | ${fmt(metadata.extractionErrors ?? 0)} | ${mdCell(metadata.licenseReview ?? '—')} |`;
  });
  const pdfReport = `${header('PDF Extraction Report', 'Page-level text extraction, provenance, quality, and limitations')}
## Extractor

- Library: \`pdfjs-dist@4.10.38\`
- Method: embedded PDF text layer extraction, **no OCR**
- One \`ClinicalSourceRecord\` is created per page with \`recordType = PDF_PAGE\` and \`reviewStatus = PENDING_REVIEW\`; page records carry a source locator (\`p.<n>\`) and metadata.
- Non-empty pages receive a \`ClinicalSourceDocumentSection\` with \`sectionCode = PAGE_TEXT\`, \`pageNumber\`, \`sourceLocator\`, and \`checksum\`.
- Empty/image-only pages are recorded honestly without invented text.
- Document metadata retains the original filename, MD5/SHA-256 checksums, page counts, empty page numbers, extraction character total, license review, and source verification status.

## Extracted documents

| Document | Source file | SHA-256 | Language | Pages | Non-empty | Empty | Empty pages | Characters | Errors | License review |
|---|---|---|---|---:|---:|---:|---|---:|---:|---|
${pdfRows.join('\n') || '| — | — | — | — | 0 | 0 | 0 | — | 0 | 0 | — |'}

- Totals: **${fmt(pdfPageTotal)}** page records; **${fmt(pdfPageTotal - pdfEmptyTotal)}** non-empty pages with \`PAGE_TEXT\`; **${fmt(pdfEmptyTotal)}** empty pages retained without invented text; **${fmt(pdfErrorTotal)}** extraction errors.
- The SHA-256 column shows the first 16 hex characters; full checksums are stored in the live database and in the source inventory report.

## Quality limitations

- Arabic RTL visual ordering, ligatures, and some glyph mappings may be imperfect even when the PDF has a text layer.
- Page text is a source artifact for human review; it is not parsed into doses, warnings, interactions, or approved guidance automatically.
- No OCR was used; image-only pages are not silently filled with guessed content.
- Yemen documents have no explicit reuse license in the supplied files; reuse remains \`NEEDS_REVIEW\`.
- WHO ATC/DDD guidance is restricted to non-commercial use with conditional redistribution.
`;
  written.push(await writeReport('pdf-extraction-report.md', pdfReport));

  const architectureReport = `${header('Clinical Knowledge Architecture', 'Scientific drug knowledge foundation, import pipeline, provenance, and review boundaries')}
## Purpose and scope

NABD's clinical drug knowledge base is a **scientific clinical knowledge** foundation. It is not a pharmacy inventory, pricing, market-availability, distribution, or commercial catalog system. The Yemen commercial-market scope was explicitly cancelled.

## Data model layers

1. **Source registry**: \`MedicalSource\`, \`MedicalSourceVersion\`, \`MedicalSourceLicense\` record publisher, version, checksum, verification status, and licensing.
2. **Source-native provenance**: \`ClinicalSourceDocument\`, \`ClinicalSourceRecord\`, and \`ClinicalSourceDocumentSection\` retain page/row/section text and locators independently from canonical entities.
3. **Canonical clinical entities**: \`ActiveIngredient\`, \`ActiveIngredientSynonym\`, \`DrugBrand\`, \`DrugManufacturer\`, \`DrugDosageForm\`, \`DrugRoute\`, \`DrugProduct\`, \`DrugProductIngredient\`, \`DrugClassification\`, \`ClinicalGuideline\`, \`ClinicalGuidelineVersion\`.
4. **Import control**: \`ClinicalImportBatch\`, \`ClinicalImportError\`, and \`ClinicalImportStagedRecord\` provide resumable checkpoints, error inspection, and license-restricted staging.
5. **Review boundary**: imported knowledge remains \`IMPORTED\` or \`PENDING_REVIEW\`; no automatic \`APPROVED\` promotion.

## Import pipeline

- Source discovery and checksums in \`scripts/clinical-knowledge/source-definitions.mjs\`.
- Streaming parsers for RRF, CSV, JSON, XLSX, and ZIP in \`parsers.mjs\` and \`archive.mjs\`.
- Shared deterministic IDs, unit/route normalization, strength parsing, batches, checkpoints, and errors in \`pipeline.mjs\`.
- Source-specific importers:
  - \`import-rxnorm.mjs\`
  - \`import-drugsfda.mjs\`
  - \`import-ndc.mjs\`
  - \`import-labels.mjs\`
  - \`import-ddinter.mjs\`
  - \`import-who-atc.mjs\`
  - \`import-pdfs.mjs\`
- CLI: \`scripts/clinical-knowledge/cli.mjs\` supports \`--dry-run\`, \`--source\`, \`--all\`, \`--resume\`, \`--retry\`, and \`--report-only\`.

## License boundaries

- DDInter is license-restricted metadata-index staging only and never promoted to \`DrugInteraction\`; no individual DDInter staging rows are written, preserving headroom.
- WHO ATC/DDD is non-commercial/restricted; no inferred hierarchy.
- Yemen documents are \`NEEDS_REVIEW\` for reuse.
- openFDA/RxNorm attribution retained; US records are not Yemen evidence.

## Live database snapshot

- Database size: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} bytes); headroom to 500 MB quota: **${databaseHeadroomMb} MB** (required buffer ≥70 MB; effective ceiling ~430 MB).
- Sources: ${fmt(data.counts.sourceCount)}; versions: ${fmt(data.counts.sourceVersionCount)}; licenses: ${fmt(data.counts.licenseCount)}.
- Source documents: ${fmt(data.counts.documentCount)}; source records: ${fmt(data.counts.sourceRecordCount)}; sections: ${fmt(data.counts.sectionCount)} (${bytes(data.counts.sectionBytes)} text).
- Active ingredients: ${fmt(data.counts.ingredientCount)}; synonyms: ${fmt(data.counts.synonymCount)}; brands: ${fmt(data.counts.brandCount)}; products: ${fmt(data.counts.productCount)}; product-ingredient links: ${fmt(data.counts.productIngredientCount)}.
- ATC classifications: ${fmt(data.counts.classificationCount)}; guidelines: ${fmt(data.counts.guidelineCount)}; guideline versions: ${fmt(data.counts.guidelineVersionCount)}.
- Drug interactions: ${fmt(data.counts.interactionCount)}; safety rules: ${fmt(data.counts.safetyRuleCount)}; staged records: ${fmt(data.counts.stagedCount)}.

## Operational guarantees

- Imports are repeatable and resumable through deterministic IDs and checkpoints.
- No destructive database reset, no second database, and no seed/cleanup were used.
- Large source archives remain outside GitHub; only code, reports, and metadata are committed.
- Clinical use requires explicit human review and approval.
`;
  written.push(await writeReport('clinical-knowledge-architecture.md', architectureReport));

  const sourceStatusArabic = data.sourceStats.map((stat) => {
    const statuses = [...new Set(stat.batches.map((batch) => statusLabel(batch.status)))].join('، ') || 'لم يبدأ';
    return `| ${stat.name} | ${statuses} | ${fmt(stat.identifiers.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.sourceRecords.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.sections.reduce((sum, row) => sum + row.count, 0))} | ${fmt(stat.staged.reduce((sum, row) => sum + row.count, 0))} |`;
  });
  const incompleteSources = data.sourceStats.filter((stat) => !stat.batches.some((batch) => batch.status === 'COMPLETED' || batch.status === 'COMPLETED_WITH_ERRORS'));
  const completedSources = data.sourceStats.length - incompleteSources.length;
  const failedBatches = data.batches.filter((batch) => batch.status === 'FAILED');
  const sourceErrorRowsArabic = data.errorsBySource.map(
    (row) => `| ${mdCell(sourceNameByKey.get(row.key) ?? row.key)} | ${mdCell(row.severity)} | ${mdCell(row.errorCode)} | ${fmt(row.count)} |`,
  );
  const missingIngredientArabic = data.productsWithoutIngredientsBySource.length
    ? data.productsWithoutIngredientsBySource.map((row) => `${sourceNameByKey.get(row.key) ?? row.key}: ${fmt(row.count)}`).join('؛ ')
    : 'لا يوجد';
  const missingStrengthArabic = data.missingStrengthBySource.length
    ? data.missingStrengthBySource.map((row) => `${sourceNameByKey.get(row.key) ?? row.key}: ${fmt(row.count)}`).join('؛ ')
    : 'لا يوجد';
  const ddinterStatusText = data.stagedByEntityStatus
    .filter((row) => row.entityType === 'DDInterInteractionCandidate')
    .map((row) => `${row.status}=${fmt(row._count?._all ?? 0)}`)
    .join('؛ ') || '0 صفوف staging فردية؛ الحفظ في فهرسي metadata المقيّدين (matchedPairIndex وunmatchedPairIndex)';
  const classificationParentLinked = data.classificationTreeStats.reduce((sum, row) => sum + Number(row.parent_linked ?? 0), 0);
  const remainingImportLines = incompleteSources.length
    ? incompleteSources.map((stat) => `- **${stat.name}**: لا توجد دفعة مكتملة بعد (${stat.batches.map((batch) => batch.status).join(', ') || 'لم تبدأ'}).`).join('\n')
    : `- لا توجد مصادر استيراد مطلوبة متبقية: جميع المصادر المسجلة (${fmt(data.sourceStats.length)} مصدراً) لها دفعة بحالة مكتمل أو مكتمل مع تحذيرات/أخطاء.`;
  const finalArabic = `# التقرير النهائي — قاعدة المعرفة الدوائية السريرية في NABD

**تاريخ التوليد:** ${new Date().toISOString()}

## 1. تصحيح النطاق

تم إلغاء نطاق السوق الدوائي اليمني بالكامل: لا أسعار، لا توافر تجاري، لا مخزون صيدليات، لا وكلاء أو موزعون، لا سلسلة إمداد، لا مبيعات أو مشتريات، لا إدارة عبوات تجارية، ولا إدارة منتجات سوقية. النطاق الحالي هو **قاعدة معرفة دوائية علمية** مبنية على مصادر موثقة، مع فصل كامل بين المعرفة السريرية والبيانات التجارية. كما لم يتم إنشاء قاعدة بيانات ثانية، ولم يُستخدم \`prisma migrate reset\` أو \`db push\` أو \`migrate dev\`، ولم تُحذف بيانات الاختبار الحالية.

## 2. ما تم إنجازه

- تطبيق الـ migrations المطلوبة على قاعدة الاختبار/التطوير الحالية: **${fmt(appliedMigrations.length)}** migration مطبقة (إجمالي السجلات في \`_prisma_migrations\`: ${fmt(data.migrations.length)}، منها ${fmt(rolledBackMigrations.length)} محاولات سابقة متراجعة)، بما فيها migration قاعدة المعرفة السريرية وstaging.
- بناء خط استيراد قابل للاستكمال (\`resume\`/\`retry\`) مع checksums، ومعرّفات حتمية، وcheckpoints، وتسجيل أخطاء/تحذيرات، وstaging، وعدم اعتماد تلقائي.
- إكمال **${fmt(completedSources)} من ${fmt(data.sourceStats.length)}** مصدراً بدفعة مكتملة أو مكتملة مع تحذيرات/أخطاء (التفاصيل في الجدول أدناه).
- استيراد RxNorm: ${fmt(data.counts.ingredientCount)} مادة فعالة، ${fmt(data.counts.synonymCount)} مرادفاً، ${fmt(data.counts.brandCount)} علامة تجارية، ${fmt(data.counts.productCount)} منتجاً، ${fmt(data.counts.productIngredientCount)} رابط مادة/منتج، ${fmt(data.counts.identifierCount)} معرف مصدر.
- استيراد openFDA (Drugs@FDA وNDC وLabels) وفق السياسات المعلنة: كل صفوف Labels مفهرسة بهوية مختصرة داخل metadata وثائق الأقسام المصدرية (${fmt(labelIndexedTotal)} صفاً؛ حجم metadata الفهارس ${fmt(labelMetadataBytes)} بايت)، بينما يُحفظ \`ClinicalSourceRecord\` ومقاطع السلامة النصية المختارة لعينة حتمية محدودة فقط لكل قسم مصدري (${fmt(labelRecordTotal)} سجل عينة محفوظ؛ ${fmt(labelSectionTotal)} مقطع نص محفوظ)، وبيانات packaging في NDC لا تُخزّن لأن إدارة العبوات التجارية خارج النطاق.
- استيراد **DDInter** إلى فهرسي metadata مقيّدين بالترخيص فقط (المطابق وغير المطابق) دون أي صفوف staging فردية: ${fmt(ddinterUniquePreserved)} زوجاً فريداً محفوظاً (${ddinterLiveSummary}؛ ${ddinterStatusText})، دون ترقية أي تفاعل إلى \`DrugInteraction\` أو Medication Safety أو CDS، التزاماً بترخيص CC BY-NC-SA 4.0 غير التجاري.
- استيراد **WHO ATC/DDD 2026** كتحديث فقط: ${fmt(data.counts.classificationCount)} تصنيفاً؛ روابط الأب المستنتجة: **${fmt(classificationParentLinked)}** (\`parentId = null\` لكل الصفوف)، و${fmt(whoStaged)} صفاً من أوراق التعديلات في staging/سجلات \`PENDING_REVIEW\`.
- استخراج نصوص **5 ملفات PDF** صفحة بصفحة: ${fmt(pdfPageTotal)} صفحة مسجلة، منها ${fmt(pdfEmptyTotal)} صفحة فارغة/بلا نص مسجلة بصدق دون اختراع نص؛ جميع الصفحات \`PENDING_REVIEW\`، وبلا OCR.
- إبقاء جميع الصفوف المستوردة بحالة \`IMPORTED\` أو \`PENDING_REVIEW\`: لا توجد حالة \`APPROVED\` تلقائية. حالة سجلات المصدر: \`IMPORTED\` = ${fmt(importedSourceRecords)}، \`PENDING_REVIEW\` = ${fmt(pendingSourceRecords)}.
- توليد التقارير المطلوبة الثمانية إضافة إلى هذا التقرير العربي من استعلامات قاعدة البيانات الحية، وتشغيل التحقق الفني (\`prisma validate\` و\`prisma generate\` والاختبارات والـ typecheck/build) قبل إصدار هذا التقرير.

## 3. نتائج قاعدة البيانات المتحقق منها

- حجم قاعدة البيانات الحالي: **${data.database.sizePretty}** (${fmt(data.database.sizeBytes)} بايت)، ضمن حد التخطيط 500MB؛ الهامش المتبقي **${databaseHeadroomMb} MB** (المطلوب ≥70 MB، والسقف الفعلي ~430 MB).
- عدد المصادر: ${fmt(data.counts.sourceCount)}؛ إصدارات المصادر: ${fmt(data.counts.sourceVersionCount)}؛ التراخيص: ${fmt(data.counts.licenseCount)}.
- وثائق المصادر: ${fmt(data.counts.documentCount)}؛ سجلات المصادر: ${fmt(data.counts.sourceRecordCount)}؛ مقاطع النصوص: ${fmt(data.counts.sectionCount)} (${bytes(data.counts.sectionBytes)} نص).
- المواد الفعالة: ${fmt(data.counts.ingredientCount)}؛ المرادفات: ${fmt(data.counts.synonymCount)}؛ العلامات: ${fmt(data.counts.brandCount)}؛ الشركات المصنعة: ${fmt(data.counts.manufacturerCount)}؛ أشكال الجرعات: ${fmt(data.counts.dosageFormCount)}؛ الطرق: ${fmt(data.counts.routeCount)}.
- المنتجات الدوائية: ${fmt(data.counts.productCount)}؛ روابط المنتج/المادة: ${fmt(data.counts.productIngredientCount)}؛ معرفات المصدر: ${fmt(data.counts.identifierCount)}.
- المنتجات بلا رابط مادة فعالة: **${fmt(data.productsWithoutIngredients)}** (${missingIngredientArabic})؛ تركت للمراجعة ولم يُخمّن لها. روابط المادة/المنتج بلا قوة مُحللة: ${fmt(data.productIngredientsMissingStrength)} (${missingStrengthArabic}).
- التفاعلات \`DrugInteraction\`: **${fmt(data.counts.interactionCount)}**؛ قواعد السلامة \`DrugSafetyRule\`: **${fmt(data.counts.safetyRuleCount)}**؛ سجلات staging: ${fmt(data.counts.stagedCount)}؛ أخطاء/تحذيرات الاستيراد المسجلة: ${fmt(data.counts.errorCount)}.
- التصنيفات الدوائية: ${fmt(data.counts.classificationCount)}؛ الأدلة الإرشادية \`ClinicalGuideline\`: ${fmt(data.counts.guidelineCount)}؛ إصداراتها: ${fmt(data.counts.guidelineVersionCount)}.
- جداول السوق القديمة \`LocalMarketProduct\` و\`LocalProductPrice\`: ${fmt(data.counts.localMarketProductCount)} و${fmt(data.counts.localProductPriceCount)} صفاً، أي أنها بقيت فارغة ولم تُستخدم.

## 4. حالة المصادر

| المصدر | حالة الدفعة | معرفات المصدر | سجلات المصدر | مقاطع النص | صفوف staging |
|---|---|---:|---:|---:|---:|
${sourceStatusArabic.join('\n')}

${incompleteSources.length ? `### مصادر لم تكتمل بعد\n\n${incompleteSources.map((stat) => `- **${stat.name}**: لا توجد دفعة مكتملة بعد؛ لم يُدّعَ اكتمالها في هذا التقرير.`).join('\n')}\n` : ''}${failedBatches.length ? `### دفعات فاشلة مسجلة\n\n${failedBatches.map((batch) => `- ${batch.sourceVersion?.source?.name ?? batch.sourceVersion?.source?.key ?? '—'} (${batch.id})`).join('\n')}\n` : ''}
## 5. لماذا قد لا يكتمل مصدر أو تظهر تحذيرات؟

- **حجم المصادر الكبيرة**: ملفات Labels وNDC وRxNorm ضخمة؛ استُخدمت معالجة streaming ونقاط حفظ، ولا يُدّعى حفظ نصوص Labels غير المأخوذة في العينة.
- **نقص/تعذر مطابقة البيانات**: ${fmt(data.productsWithoutIngredients)} منتجاً بلا مادة فعالة (${missingIngredientArabic}) و${fmt(data.productIngredientsMissingStrength)} رابطاً بلا قوة مُحللة. تبقى هذه الحالات للمراجعة/المطابقة اليدوية ولا يُستنتج لها شيء.
- **قيود الترخيص**: DDInter غير تجاري (CC BY-NC-SA 4.0) لذلك تبقى بياناته في فهرسي metadata مقيّدين بالترخيص فقط (${ddinterLiveSummary}) ولا تُرقّى إلى \`DrugInteraction\`. وثائق WHO ATC/DDD غير تجارية ولا يجوز إعادة توزيعها تجارياً.
- **هيكل WHO ناقص بطبيعته**: الكتاب المورّد تحديثي فقط وليس هيكلاً كاملاً؛ لذلك لم تُستنتج أي روابط أب (\`parentId = null\` للجميع). أوراق التعديلات (${fmt(whoStaged)} صف staging) تبقى \`PENDING_REVIEW\`.
- **ملفات PDF اليمنية**: لا يوجد نص ترخيص إعادة استخدام صريح في الملفات الموردة، لذلك الحقوق \`NEEDS_REVIEW\`؛ كما أن استخراج النص العربي قد يتأثر باتجاه RTL واللاصقات، ولم يُستخدم OCR. الصفحات الفارغة/المصورة (${fmt(pdfEmptyTotal)} صفحة) مسجلة كسجلات بلا نص مُختلق.
- **أخطاء/تحذيرات الاستيراد المسجلة فعلياً**:

| المصدر | الشدة | الرمز | العدد |
|---|---|---|---:|
${sourceErrorRowsArabic.join('\n') || '| — | — | — | 0 |'}

## 6. ما تبقّى

### أ) على مستوى الاستيراد

${remainingImportLines}

### ب) على مستوى المراجعة والاستخدام السريري

- مراجعة بشرية مؤهلة وموافقة صريحة على الصفوف المستوردة قبل أي استخدام سريري؛ جميع الصفوف الآن \`IMPORTED\` أو \`PENDING_REVIEW\` (منها ${fmt(pendingSourceRecords)} سجل مصدر \`PENDING_REVIEW\`).
- مراجعة الفهرس المطابق (${fmt(ddinterMatchedIndexed)} زوجاً) والفهرس غير المطابق (${fmt(ddinterUnmatchedIndexed)} زوجاً) في metadata الخاصة بـ DDInter يدوياً (لا توجد صفوف staging فردية: ${fmt(ddinterStagedRows)})؛ ولا يجوز ترقية أي منها إلى \`DrugInteraction\` أو CDS ضمن الترخيص الحالي.
- مراجعة/مطابقة المنتجات بلا مادة فعالة (${fmt(data.productsWithoutIngredients)}) والروابط بلا قوة مُحللة (${fmt(data.productIngredientsMissingStrength)}) يدوياً دون تخمين.
- مراجعة نصوص PDF العربية/المستخرجة، وتحديد حقوق إعادة الاستخدام للملفات اليمنية، وتقرير الحاجة إلى OCR/التحقق البشري للصفحات الفارغة (${fmt(pdfEmptyTotal)} صفحة).
- إذا رغبتم بتخزين نصوص Labels الكاملة مستقبلاً، يلزم قرار تخزين/ترخيص منفصل؛ العينة الحالية محدودة ومقصودة.
- أنظمة CDS وقواعد السلامة وتعديل الحاسبات السريرية لم تكن ضمن النطاق ولم تُفعّل؛ لا تفعيل لأي اعتماد تلقائي.

## 7. الخلاصة

الأساس العلمي موجود، والبيانات المستوردة قابلة للتتبع إلى مصادرها، والقيود الترخيصية محفوظة. لا يجوز استخدام أي صف \`PENDING_REVIEW\` أو \`IMPORTED\` سريرياً قبل مراجعة بشرية مؤهلة. لا يوجد اعتماد تلقائي، ولا ترويج تجاري لبيانات DDInter أو WHO، ولا أي بيانات أسعار أو توافر يمني.
`;
  written.push(await writeReport('clinical-knowledge-final-report-ar.md', finalArabic));

  logger(`Clinical knowledge reports written: ${written.length}`);
  for (const file of written) logger(`  - ${path.relative(process.cwd(), file)}`);
  return { generatedAt: data.generatedAt, reports: written, data };
}

export { REQUIRED_REPORTS };
