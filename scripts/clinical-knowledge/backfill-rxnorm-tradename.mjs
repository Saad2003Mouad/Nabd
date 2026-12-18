import { createHash } from 'node:crypto';
import { listZipEntries, openZipEntry } from './archive.mjs';
import { parseRrf } from './parsers.mjs';
import {
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  fileHashes,
  finishBatch,
  recordImportError,
  updateBatchCheckpoint,
} from './pipeline.mjs';
import { SOURCE_DEFINITIONS, discoverSourceFiles } from './source-definitions.mjs';

const PRODUCT_TYPES = new Set(['SCD', 'SCDG', 'SBD', 'SBDG']);
const BRANDED_TYPES = new Set(['SBD', 'SBDG', 'SBDC', 'SBDF']);
const BACKFILL_ID = 'rxnorm-tradename-ingredients-v1';

export async function parseRxNormProductTradenameFallback(zipPath) {
  const entries = await listZipEntries(zipPath);
  const bySuffix = (suffix) => {
    const matches = entries.filter((entry) => entry.name.endsWith(suffix));
    if (matches.length !== 1) throw new Error(`RxNorm archive must contain exactly one ${suffix}`);
    return matches[0];
  };
  const consoEntry = bySuffix('RXNCONSO.RRF');
  const relEntry = bySuffix('RXNREL.RRF');

  const productCuis = new Set();
  const brandedCuis = new Set();
  const openedConso = await openZipEntry(zipPath, consoEntry);
  const consoResult = await parseRrf(openedConso.stream, (fields) => {
    if (fields[11] !== 'RXNORM') return;
    const cui = fields[0];
    const tty = fields[12];
    if (!cui || !PRODUCT_TYPES.has(tty)) return;
    productCuis.add(cui);
    if (BRANDED_TYPES.has(tty)) brandedCuis.add(cui);
  });
  await openedConso.complete;

  const fallback = new Map();
  const openedRel = await openZipEntry(zipPath, relEntry);
  const relResult = await parseRrf(openedRel.stream, (fields) => {
    if (fields[10] !== 'RXNORM') return;
    const a = fields[0];
    const b = fields[4];
    const rela = fields[7];
    if (rela !== 'has_tradename' && rela !== 'tradename_of') return;
    if (!a || !b || !productCuis.has(a) || !productCuis.has(b)) return;
    const brandedA = brandedCuis.has(a);
    const brandedB = brandedCuis.has(b);
    if (brandedA === brandedB) return;
    const brandedCui = brandedA ? a : b;
    const genericCui = brandedA ? b : a;
    if (brandedCui === genericCui) return;
    let targets = fallback.get(brandedCui);
    if (!targets) {
      targets = new Set();
      fallback.set(brandedCui, targets);
    }
    targets.add(genericCui);
  });
  await openedRel.complete;

  return {
    fallback,
    stats: {
      consoLines: consoResult.lines,
      relLines: relResult.lines,
      productConcepts: productCuis.size,
      brandedProductConcepts: brandedCuis.size,
      brandedProductsWithFallback: fallback.size,
      tradenameFallbackEdges: [...fallback.values()].reduce((sum, targets) => sum + targets.size, 0),
    },
  };
}

export async function backfillRxNormTradenameIngredients(prisma, { logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const zipPath = files.rxnorm;
  const fileInfo = await fileHashes(zipPath);
  const definition = SOURCE_DEFINITIONS.rxnorm;
  const meta = await ensureSourceMetadata(prisma, definition, fileInfo.sha256);
  const idempotencyKey = `${definition.key}:${fileInfo.sha256}:${BACKFILL_ID}`;
  const now = new Date();

  let batch = await prisma.clinicalImportBatch.findUnique({ where: { idempotencyKey } });
  if (batch && (batch.status === 'COMPLETED' || batch.status === 'COMPLETED_WITH_ERRORS')) {
    logger(`RxNorm tradename fallback backfill already completed (${batch.id}); no duplicate writes performed.`);
    return { batch, skipped: true, summary: batch.summary, stats: batch.summary?.stats ?? null };
  }
  if (!batch) {
    batch = await prisma.clinicalImportBatch.create({
      data: {
        id: deterministicId('batch', idempotencyKey),
        sourceVersionId: meta.version.id,
        idempotencyKey,
        importerVersion: `nabd-clinical-importer-backfill-${BACKFILL_ID}`,
        inputChecksum: fileInfo.sha256,
        status: 'RUNNING',
        startedAt: now,
        summary: {
          sourceKey: definition.key,
          backfill: BACKFILL_ID,
          options: { source: 'rxnorm', relation: 'has_tradename/tradename_of product-to-product' },
          checkpoints: {},
          parsed: {},
          stats: {},
          notes: [],
          startedAt: now.toISOString(),
        },
      },
    });
  } else {
    const current = batch.summary && typeof batch.summary === 'object' && !Array.isArray(batch.summary) ? batch.summary : {};
    batch = await prisma.clinicalImportBatch.update({
      where: { id: batch.id },
      data: {
        status: 'RUNNING',
        startedAt: batch.startedAt ?? now,
        completedAt: null,
        summary: { ...current, resumedAt: now.toISOString() },
      },
    });
  }

  try {
    logger('RxNorm tradename backfill: reading product-to-product tradename relations from RXNREL.RRF...');
    const parsed = await parseRxNormProductTradenameFallback(zipPath);
    logger(`RxNorm tradename backfill: parsed ${parsed.stats.brandedProductsWithFallback.toLocaleString('en-US')} branded products with ${parsed.stats.tradenameFallbackEdges.toLocaleString('en-US')} fallback edges`);

    const sourceId = meta.source.id;
    const [productIdentifiers, ingredientIdentifiers, existingLinks] = await Promise.all([
      prisma.sourceRecordIdentifier.findMany({
        where: { sourceId, entityType: 'DrugProduct', externalId: { startsWith: 'RXCUI:' } },
        select: { externalId: true, entityId: true },
      }),
      prisma.sourceRecordIdentifier.findMany({
        where: { sourceId, entityType: 'ActiveIngredient', externalId: { startsWith: 'RXCUI:' } },
        select: { externalId: true, entityId: true },
      }),
      prisma.drugProductIngredient.findMany({
        select: {
          productId: true,
          ingredientId: true,
          strengthValue: true,
          strengthUnitId: true,
          basisValue: true,
          basisUnitId: true,
        },
      }),
    ]);
    const productIdByCui = new Map(productIdentifiers.map((row) => [row.externalId.slice('RXCUI:'.length), row.entityId]));
    const ingredientCuiById = new Map(ingredientIdentifiers.map((row) => [row.entityId, row.externalId.slice('RXCUI:'.length)]));
    const linksByProductId = new Map();
    for (const row of existingLinks) {
      let list = linksByProductId.get(row.productId);
      if (!list) {
        list = [];
        linksByProductId.set(row.productId, list);
      }
      list.push(row);
    }

    const planned = new Map();
    let candidateProductsMissingIngredients = 0;
    let candidateProductsAlreadyLinked = 0;
    let fallbackSourceWithoutIngredient = 0;
    let unmappedSourceProduct = 0;
    let skippedMissingIngredientCui = 0;
    for (const [brandedCui, genericCuis] of parsed.fallback) {
      const brandedProductId = productIdByCui.get(brandedCui);
      if (!brandedProductId) {
        unmappedSourceProduct += 1;
        continue;
      }
      if ((linksByProductId.get(brandedProductId)?.length ?? 0) > 0) {
        candidateProductsAlreadyLinked += 1;
        continue;
      }
      candidateProductsMissingIngredients += 1;
      let addedForBranded = false;
      for (const genericCui of genericCuis) {
        const genericProductId = productIdByCui.get(genericCui);
        if (!genericProductId) continue;
        const genericLinks = linksByProductId.get(genericProductId) ?? [];
        if (!genericLinks.length) continue;
        for (const link of genericLinks) {
          const ingredientCui = ingredientCuiById.get(link.ingredientId);
          if (!ingredientCui) {
            skippedMissingIngredientCui += 1;
            continue;
          }
          const id = deterministicId('rxn_dpi', `${brandedCui}:${ingredientCui}`);
          if (planned.has(id)) continue;
          planned.set(id, {
            id,
            productId: brandedProductId,
            ingredientId: link.ingredientId,
            strengthValue: link.strengthValue,
            strengthUnitId: link.strengthUnitId,
            basisValue: link.basisValue,
            basisUnitId: link.basisUnitId,
            createdAt: now,
          });
          addedForBranded = true;
        }
      }
      if (!addedForBranded) fallbackSourceWithoutIngredient += 1;
    }

    const rows = [...planned.values()];
    logger(`RxNorm tradename backfill: ${candidateProductsMissingIngredients.toLocaleString('en-US')} branded products lack ingredients; ${rows.length.toLocaleString('en-US')} product-ingredient links planned`);
    const chunkSize = 1000;
    let linksCreated = 0;
    let linksSkipped = 0;
    let processed = 0;
    for (let offset = 0; offset < rows.length; offset += chunkSize) {
      const slice = rows.slice(offset, offset + chunkSize);
      const result = await prisma.$transaction(async (tx) => {
        const created = await tx.drugProductIngredient.createMany({ data: slice, skipDuplicates: true });
        const skipped = slice.length - created.count;
        await updateBatchCheckpoint(tx, batch.id, {
          recordsRead: slice.length,
          recordsCreated: created.count,
          recordsSkipped: skipped,
          recordsUpdated: 0,
          recordsFailed: 0,
          summary: {
            checkpoints: { rxnorm_tradename_backfill_links: offset + slice.length },
            stats: {
              linksPlanned: rows.length,
              linksCreatedThisRun: created.count,
              linksSkippedThisRun: skipped,
            },
          },
        });
        return { ...created, skipped };
      }, { timeout: 180000, maxWait: 30000 });
      linksCreated += result.count;
      linksSkipped += result.skipped;
      processed += slice.length;
      process.stdout.write(`\r  RxNorm tradename fallback links: ${Math.min(rows.length, offset + slice.length).toLocaleString('en-US')}/${rows.length.toLocaleString('en-US')}   `);
    }
    if (processed) process.stdout.write('\n');

    const remainingRows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM "DrugProduct" p
       JOIN "SourceRecordIdentifier" sri ON sri."entityId" = p.id AND sri."entityType" = 'DrugProduct'
       WHERE sri."sourceId" = $1 AND sri."externalId" LIKE 'RXCUI:%'
         AND NOT EXISTS (SELECT 1 FROM "DrugProductIngredient" dpi WHERE dpi."productId" = p.id)`,
      sourceId,
    );
    const remainingProductsWithoutIngredients = Number(remainingRows?.[0]?.count ?? 0);
    const linksPresentNow = rows.length
      ? await prisma.drugProductIngredient.count({ where: { id: { in: rows.map((row) => row.id) } } })
      : 0;

    if (remainingProductsWithoutIngredients > 0) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugProduct',
        errorCode: 'RXNORM_PRODUCTS_WITHOUT_INGREDIENT_REMAINING',
        message: `${remainingProductsWithoutIngredients} RxNorm products still have no resolved ingredient row after explicit tradename fallback`,
        details: { remainingProductsWithoutIngredients, candidateProductsMissingIngredients, fallbackSourceWithoutIngredient },
      });
    }

    const finalSummary = {
      parsed: parsed.stats,
      stats: {
        candidateProductsMissingIngredients,
        candidateProductsAlreadyLinked,
        fallbackSourceWithoutIngredient,
        unmappedSourceProduct,
        skippedMissingIngredientCui,
        linksPlanned: rows.length,
        linksCreatedThisRun: linksCreated,
        linksSkippedThisRun: linksSkipped,
        linksPresentForPlannedRows: linksPresentNow,
        recordsSubmittedThisRun: processed,
        remainingProductsWithoutIngredients,
      },
      method: 'Explicit RxNorm product-to-product tradename relations (has_tradename/tradename_of) from SBD/SBDG to SCD/SCDG; linked ingredient rows copy the explicitly related generic product ingredient rows, without inferring strengths or parents.',
      notes: [
        'This remediation only follows explicit product-to-product RxNorm tradename relations; unresolved products are never guessed.',
        'Copied ingredient links may carry null strength when the related group product has no strength; no dose is inferred.',
        'All imported products remain IMPORTED; no clinical approval was applied.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: remainingProductsWithoutIngredients > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: { ...finalSummary, checkpoints: { rxnorm_tradename_backfill_links: rows.length } },
    });
    logger(`RxNorm tradename backfill finished: ${finished.status} (${linksCreated.toLocaleString('en-US')} links created this run; ${remainingProductsWithoutIngredients.toLocaleString('en-US')} RxNorm products still without ingredients)`);
    return { batch: finished, skipped: false, stats: finalSummary.stats, parsed: parsed.stats, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}

if (process.argv[1]?.endsWith('backfill-rxnorm-tradename.mjs')) {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient({ log: ['warn', 'error'] });
  try {
    const result = await backfillRxNormTradenameIngredients(prisma, { logger: console.log });
    console.log(JSON.stringify({ batchId: result.batch.id, status: result.batch.status, skipped: result.skipped, stats: result.stats }, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
