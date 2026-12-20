import path from 'node:path';
import { nameMatchKey } from './parsers.mjs';
import {
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  fileHashes,
  finishBatch,
  getOrCreateBatch,
  normalizeRoute,
  normalizeRoutes,
  recordImportError,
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

export async function importNdc(prisma, { resume = false, retry = false, logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const zipPath = files.ndc;
  const fileInfo = await fileHashes(zipPath);
  const definition = SOURCE_DEFINITIONS.ndc;
  const meta = await ensureSourceMetadata(prisma, definition, fileInfo.sha256);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: fileInfo.sha256,
    options: { source: 'ndc' },
    resume,
    retry,
  });
  if (completed) {
    logger(`NDC batch already completed (${batch.id}); no duplicate import performed.`);
    return { batch, skipped: true };
  }
  if (meta.license.useType === 'NON_COMMERCIAL' || meta.license.commercialUse === 'PROHIBITED') {
    throw new Error('NDC license unexpectedly marked restricted; refusing canonical import.');
  }

  try {
    const doc = await upsertOpenFdaDocument(prisma, {
      sourceId: meta.source.id,
      sourceVersionId: meta.version.id,
      licenseId: meta.license.id,
      externalId: path.basename(zipPath),
      title: 'openFDA NDC Directory snapshot',
      documentType: 'OPENFDA_NDC_JSON',
      checksum: fileInfo.sha256,
      metadata: {
        file: path.basename(zipPath),
        sizeBytes: fileInfo.sizeBytes,
        md5: fileInfo.md5,
        excludedFromStorage: ['packaging (commercial packaging management out of scope)'],
      },
    });
    const ctx = await createOpenFdaContext(prisma, { batchId: batch.id, sourceSystem: 'openFDA_NDC' });
    const now = new Date();
    const run = {
      rawProducts: 0,
      packagingEntriesParsedNotStored: 0,
      recordsWithPackaging: 0,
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
      rxcuiCrosswalkCandidates: 0,
      ambiguousMatches: 0,
      unresolvedProductExamples: [],
      unparsedStrengthExamples: [],
    };

    const transformRecord = async (raw, recordIndex) => {
      const chunk = emptyOpenFdaChunk();
      chunk.recordsRead = 1;
      run.rawProducts += 1;
      const productNdc = String(raw.product_ndc ?? '').trim() || `record-${recordIndex}`;
      const brandName = String(raw.brand_name ?? '').trim();
      const genericName = String(raw.generic_name ?? '').trim();
      const labelerName = String(raw.labeler_name ?? '').trim();
      const productKey = productNdc;
      const productId = deterministicId('ndc_prod', productKey);
      const brandId = brandName ? ensureOpenFdaBrand(ctx, chunk, now, brandName) : null;
      if (brandId) run.productsWithBrand += 1;
      const manufacturerId = labelerName ? ensureOpenFdaManufacturer(ctx, chunk, now, labelerName) : null;
      if (manufacturerId) run.productsWithManufacturer += 1;
      const dosageFormId = ensureOpenFdaDosageForm(ctx, chunk, now, raw.dosage_form);
      if (!dosageFormId) run.dosageFormMissing += 1;

      const rawRoutes = asArray(raw.route).map((value) => String(value ?? '').trim()).filter(Boolean);
      const mappedRoutes = normalizeRoutes(rawRoutes);
      if (rawRoutes.length > 1) run.productsWithMultipleRoutes += 1;
      const mappedRouteCodes = mappedRoutes.map((route) => route.code).filter((code) => ctx.routes.has(code));
      const routeId = mappedRouteCodes.length ? ctx.routes.get(mappedRouteCodes[0]) ?? null : null;
      if (rawRoutes.length && !routeId) run.routeUnmapped += 1;

      const packaging = asArray(raw.packaging);
      run.packagingEntriesParsedNotStored += packaging.length;
      if (packaging.length) run.recordsWithPackaging += 1;
      const rxcui = asArray(raw.openfda?.rxcui).map((value) => String(value ?? '').trim()).filter(Boolean);

      const genericKey = nameMatchKey(genericName);
      const brandKey = nameMatchKey(brandName);
      const canonicalName = brandName && genericName && brandKey !== genericKey
        ? `${brandName} (${genericName})`
        : brandName || genericName || productNdc;
      const kind = brandName && genericName && brandKey !== genericKey ? 'BRAND' : 'GENERIC';

      const ingredients = asArray(raw.active_ingredients);
      if (ingredients.length > 1) run.productsWithMultipleIngredients += 1;
      const seenIngredientIds = new Set();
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
        const strength = openFdaStrength(ctx, ingredient?.strength, run);
        if (strength.strengthParseReason && strength.strengthParseReason !== 'EMPTY') {
          const rawStrengthValue = String(ingredient?.strength ?? '').trim();
          if (run.unparsedStrengthExamples.length < 20) {
            run.unparsedStrengthExamples.push({
              productNdc,
              ingredient: ingredientName,
              raw: rawStrengthValue,
              reason: strength.strengthParseReason,
            });
          }
        }
        chunk.productIngredients.push({
          id: deterministicId('ndc_pi', `${productKey}:${ingredientId}`),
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
      if (!seenIngredientIds.size) {
        run.productsWithoutIngredient += 1;
        if (run.unresolvedProductExamples.length < 20) {
          run.unresolvedProductExamples.push({ productNdc, brandName, genericName });
        }
      }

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
      run.ambiguousMatches += chunk.crosswalkCandidates.length;
      mappedRouteCodes.forEach((code, routeIndex) => {
        const rawRoute = mappedRoutes.find((route) => route.code === code)?.raw ?? null;
        chunk.productRoutes.push({
          id: deterministicId('ndc_pr', `${productKey}:${code}`),
          productId,
          routeId: ctx.routes.get(code),
          rawRoute,
          isPrimary: routeIndex === 0,
          createdAt: now,
        });
        run.productRouteLinks += 1;
      });
      for (const cui of rxcui) {
        // Preserve the NDC->RxCUI cross-source candidate for review; never merge
        // canonical products automatically (RxNorm import owns RXCUI identifiers).
        chunk.crosswalkCandidates.push({
          id: deterministicId('xwalk', `openFDA_NDC:${productNdc}:RXCUI:${cui}`),
          batchId: batch.id,
          entityType: 'DrugProduct',
          entityId: productId,
          sourceSystem: 'openFDA_NDC',
          sourceNativeId: productNdc,
          targetSystem: 'RXCUI',
          targetId: cui,
          matchClassification: 'Requires Review',
          confidence: null,
          reason: 'NDC record carries an RxCUI crosswalk identifier; requires human verification before linking to an RxNorm product.',
          candidates: [{ system: 'RXCUI', id: cui }],
          evidenceSource: 'openFDA NDC openfda.rxcui field; product_ndc attribution',
          createdAt: now,
        });
        run.rxcuiCrosswalkCandidates += 1;
      }
      chunk.identifiers.push({
        id: deterministicId('sri', `${meta.source.id}:DrugProduct:NDC:${productNdc}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        entityType: 'DrugProduct',
        entityId: productId,
        externalId: `NDC:${productNdc}`,
        isPrimary: true,
        sourceUrl: definition.sourceUrl,
        recordChecksum: null,
        importedAt: now,
      });
      return chunk;
    };

    const result = await streamOpenFdaImport(prisma, batch, zipPath, transformRecord, {
      stage: 'ndc_records',
      chunkSize: 1000,
      label: 'NDC records',
    });

    if (run.productsWithoutIngredient > 0) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugProduct',
        errorCode: 'NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT',
        message: `${run.productsWithoutIngredient} NDC products have no active ingredient relation`,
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
        'NDC packaging arrays are counted but intentionally not stored: commercial packaging management is out of scope.',
        'NDC product_ndc values are preserved as source identifiers; multi-route products keep every mapped route in DrugProductRoute, and openFDA rxcui values are stored only as ClinicalCrosswalkCandidate rows requiring human review (never auto-merged).',
        'Strength raw text, numeric values, kind (strength/concentration/dose/total product quantity), and parse failure reason are preserved separately.',
        'US NDC listing is not evidence of Yemen registration, availability, price, or distribution.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 || run.productsWithoutIngredient > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`NDC import finished: ${finished.status}`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
