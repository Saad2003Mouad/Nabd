import path from 'node:path';
import { nameMatchKey } from './parsers.mjs';
import {
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  fileHashes,
  finishBatch,
  getOrCreateBatch,
  normalizeRoutes,
  recordImportError,
  updateBatchCheckpoint,
} from './pipeline.mjs';
import { SOURCE_DEFINITIONS, discoverSourceFiles } from './source-definitions.mjs';
import { emptyOpenFdaChunk, streamOpenFdaImport, upsertOpenFdaDocument } from './openfda-common.mjs';
import {
  createOpenFdaContext,
  ensureOpenFdaBrand,
  ensureOpenFdaDosageForm,
  ensureOpenFdaIngredient,
  ensureOpenFdaManufacturer,
  openFdaStrength,
} from './openfda-context.mjs';

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export async function importDrugsFda(prisma, { resume = false, retry = false, logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const zipPath = files.drugsfda;
  const fileInfo = await fileHashes(zipPath);
  const definition = SOURCE_DEFINITIONS.drugsfda;
  const meta = await ensureSourceMetadata(prisma, definition, fileInfo.sha256);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: fileInfo.sha256,
    options: { source: 'drugsfda' },
    resume,
    retry,
  });
  if (completed) {
    logger(`Drugs@FDA batch already completed (${batch.id}); no duplicate import performed.`);
    return { batch, skipped: true };
  }
  if (meta.license.useType === 'NON_COMMERCIAL' || meta.license.commercialUse === 'PROHIBITED') {
    throw new Error('Drugs@FDA license unexpectedly marked restricted; refusing canonical import.');
  }

  try {
    const doc = await upsertOpenFdaDocument(prisma, {
      sourceId: meta.source.id,
      sourceVersionId: meta.version.id,
      licenseId: meta.license.id,
      externalId: path.basename(zipPath),
      title: 'openFDA Drugs@FDA snapshot',
      documentType: 'OPENFDA_DRUGSFDA_JSON',
      checksum: fileInfo.sha256,
      metadata: { file: path.basename(zipPath), sizeBytes: fileInfo.sizeBytes, md5: fileInfo.md5 },
    });
    const ctx = await createOpenFdaContext(prisma, { batchId: batch.id, sourceSystem: 'openFDA_DrugsFDA' });
    const now = new Date();
    const run = {
      rawProducts: 0,
      applicationsWithoutProducts: 0,
      productsWithoutIngredient: 0,
      productIngredientLinks: 0,
      duplicateIngredientInProduct: 0,
      strengthParsed: 0,
      strengthUnparsed: 0,
      strengthMissing: 0,
      strengthOutOfRange: 0,
      routeUnmapped: 0,
      productsWithMultipleRoutes: 0,
      productRouteLinks: 0,
      dosageFormMissing: 0,
      productsWithMultipleIngredients: 0,
      productsWithBrand: 0,
      productsWithManufacturer: 0,
      ambiguousMatches: 0,
      unresolvedProductExamples: [],
      unparsedStrengthExamples: [],
    };

    const transformRecord = async (raw, recordIndex) => {
      const chunk = emptyOpenFdaChunk();
      chunk.recordsRead = 1;
      const applicationNumber = String(raw.application_number ?? '').trim() || `record-${recordIndex}`;
      const sponsorName = String(raw.sponsor_name ?? '').trim() || null;
      const submissions = asArray(raw.submissions);
      const products = asArray(raw.products);
      const applicationDocs = submissions.reduce((sum, submission) => sum + asArray(submission?.application_docs).length, 0);
      const marketingStatuses = [...new Set(products.map((product) => String(product?.marketing_status ?? '').trim()).filter(Boolean))];

      chunk.sourceRecords.push({
        id: deterministicId('csrec', `${doc.id}:${applicationNumber}`),
        sourceDocumentId: doc.id,
        externalId: applicationNumber,
        recordType: 'FDA_DRUG_APPLICATION',
        sourceLocator: `application_number:${applicationNumber}`,
        sourceUrl: definition.sourceUrl,
        recordChecksum: null,
        metadata: {
          sponsorName,
          submissionCount: submissions.length,
          applicationDocumentCount: applicationDocs,
          productCount: products.length,
          marketingStatuses,
        },
        reviewStatus: 'IMPORTED',
        importedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      if (!products.length) run.applicationsWithoutProducts += 1;
      const manufacturerId = ensureOpenFdaManufacturer(ctx, chunk, now, sponsorName);

      for (const product of products) {
        run.rawProducts += 1;
        const productNumber = String(product?.product_number ?? '').trim() || 'unknown';
        const productKey = `${applicationNumber}:${productNumber}`;
        const productId = deterministicId('fda_prod', productKey);
        const brandName = String(product?.brand_name ?? '').trim();
        const brandId = brandName ? ensureOpenFdaBrand(ctx, chunk, now, brandName) : null;
        if (brandId) run.productsWithBrand += 1;
        if (manufacturerId) run.productsWithManufacturer += 1;
        const dosageFormId = ensureOpenFdaDosageForm(ctx, chunk, now, product?.dosage_form);
        if (!dosageFormId) run.dosageFormMissing += 1;
        const rawRoute = String(product?.route ?? '').trim();
        const mappedRoutes = normalizeRoutes(rawRoute);
        if (mappedRoutes.length > 1) run.productsWithMultipleRoutes += 1;
        const mappedRouteCodes = mappedRoutes.map((route) => route.code).filter((code) => ctx.routes.has(code));
        const routeId = mappedRouteCodes.length ? ctx.routes.get(mappedRouteCodes[0]) ?? null : null;
        if (rawRoute && !routeId) run.routeUnmapped += 1;

        const ingredients = asArray(product?.active_ingredients);
        const ingredientNames = ingredients.map((ingredient) => String(ingredient?.name ?? '').trim()).filter(Boolean);
        const canonicalName = brandName || ingredientNames.join(' / ') || `${applicationNumber}-${productNumber}`;
        const appPrefix = applicationNumber.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase();
        const kind = appPrefix === 'ANDA' ? 'GENERIC' : appPrefix === 'BLA' ? 'BIOLOGIC' : 'BRAND';
        const ingredientIds = new Set();
        const seenIngredientIds = new Set();
        if (ingredients.length > 1) run.productsWithMultipleIngredients += 1;

        for (const ingredient of ingredients) {
          const ingredientName = String(ingredient?.name ?? '').trim();
          if (!ingredientName) continue;
          const ingredientId = ensureOpenFdaIngredient(ctx, chunk, now, ingredientName);
          if (!ingredientId) continue;
          if (seenIngredientIds.has(ingredientId)) {
            run.duplicateIngredientInProduct += 1;
            continue;
          }
          seenIngredientIds.add(ingredientId);
          ingredientIds.add(ingredientId);
          const strength = openFdaStrength(ctx, ingredient?.strength, run);
          if (strength.strengthParseReason && strength.strengthParseReason !== 'EMPTY') {
            if (run.unparsedStrengthExamples.length < 20) {
              run.unparsedStrengthExamples.push({
                productKey,
                ingredient: ingredientName,
                raw: String(ingredient?.strength ?? '').trim(),
                reason: strength.strengthParseReason,
              });
            }
          }
          chunk.productIngredients.push({
            id: deterministicId('fda_pi', `${productKey}:${ingredientId}`),
            productId,
            ingredientId,
            strengthValue: strength.strengthValue,
            strengthUnitId: strength.strengthUnitId,
            basisValue: strength.basisValue,
            basisUnitId: strength.basisUnitId,
            strengthRaw: strength.strengthRaw ?? null,
            strengthKind: strength.strengthKind ?? 'UNKNOWN',
            strengthParseReason: strength.strengthParseReason ?? null,
            createdAt: now,
          });
          run.productIngredientLinks += 1;
        }
        if (!ingredientIds.size) {
          run.productsWithoutIngredient += 1;
          if (run.unresolvedProductExamples.length < 20) {
            run.unresolvedProductExamples.push({ applicationNumber, productNumber, brandName, productKey });
          }
        }

        run.ambiguousMatches += chunk.crosswalkCandidates.length;
        mappedRouteCodes.forEach((code, routeIndex) => {
          chunk.productRoutes.push({
            id: deterministicId('fda_pr', `${productKey}:${code}`),
            productId,
            routeId: ctx.routes.get(code),
            rawRoute: rawRoute || null,
            isPrimary: routeIndex === 0,
            createdAt: now,
          });
          run.productRouteLinks += 1;
        });
        chunk.products.push({
          id: productId,
          canonicalName,
          normalizedName: nameMatchKey(canonicalName),
          kind,
          dosageFormId,
          routeId,
          manufacturerId,
          brandId,
          packageDescription: null,
          countryCode: 'US',
          reviewStatus: 'IMPORTED',
          createdAt: now,
          updatedAt: now,
        });
        chunk.identifiers.push({
          id: deterministicId('sri', `${meta.source.id}:DrugProduct:FDA_APPLICATION:${productKey}`),
          sourceId: meta.source.id,
          sourceVersionId: meta.version.id,
          entityType: 'DrugProduct',
          entityId: productId,
          externalId: `APPLICATION:${applicationNumber}:PRODUCT:${productNumber}`,
          isPrimary: true,
          sourceUrl: definition.sourceUrl,
          recordChecksum: null,
          importedAt: now,
        });
      }
      return chunk;
    };

    const result = await streamOpenFdaImport(prisma, batch, zipPath, transformRecord, {
      stage: 'drugsfda_records',
      chunkSize: 1000,
      label: 'Drugs@FDA records',
    });

    if (run.productsWithoutIngredient > 0) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugProduct',
        errorCode: 'FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT',
        message: `${run.productsWithoutIngredient} Drugs@FDA products have no active ingredient relation`,
        details: { count: run.productsWithoutIngredient, examples: run.unresolvedProductExamples },
      });
    }
    const errorCount = await prisma.clinicalImportError.count({ where: { batchId: batch.id, severity: 'ERROR' } });
    const finalSummary = {
      parsed: {
        rawRecords: result.parsed.records,
        malformed: result.parsed.malformed,
        rawProducts: run.rawProducts,
      },
      stats: {
        ...run,
        created: result.totals.created,
        skippedExistingRows: result.totals.skipped,
        rawRecordsProcessedThisRun: result.totals.recordsRead,
      },
      notes: [
        'Each FDA application product is imported as its own DrugProduct; application-number identifiers preserve provenance.',
        'Source brand_name values are retained as DrugBrand labels, including generic-labelled ANDA products; this is not proof of a proprietary brand or Yemen availability.',
        'Explicit multi-route values are stored in DrugProductRoute while routeId keeps the primary route; raw strength text and parse reasons are preserved.',
        'FDA marketing status and application data are source metadata, not a commercial registration or availability catalog.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 || run.productsWithoutIngredient > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`Drugs@FDA import finished: ${finished.status}`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
