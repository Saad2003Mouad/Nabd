import path from 'node:path';
import { listZipEntries, openZipEntry } from './archive.mjs';
import { parseJsonArrayField } from './parsers.mjs';
import { recordImportError, updateBatchCheckpoint, deterministicId } from './pipeline.mjs';

export async function openOpenFdaZip(zipPath) {
  const entries = await listZipEntries(zipPath);
  const jsonEntries = entries.filter((entry) => entry.name.toLowerCase().endsWith('.json'));
  if (jsonEntries.length !== 1) throw new Error(`${path.basename(zipPath)} must contain exactly one JSON file, found ${jsonEntries.length}`);
  const opened = await openZipEntry(zipPath, jsonEntries[0]);
  return { entries, jsonEntry: jsonEntries[0], opened };
}

export async function parseOpenFdaZip(zipPath, onRecord) {
  const { entries, jsonEntry, opened } = await openOpenFdaZip(zipPath);
  try {
    const result = await parseJsonArrayField(opened.stream, 'results', onRecord);
    await opened.complete;
    return { entries, jsonEntry, ...result };
  } catch (error) {
    opened.stream?.destroy?.();
    try {
      await opened.complete;
    } catch {
      // The pipeline is aborted because the consumer failed; consume its rejection
      // so callers can record the original import error and fail the batch cleanly.
    }
    throw error;
  }
}

export async function upsertOpenFdaDocument(prisma, { sourceId, sourceVersionId, licenseId, externalId, title, documentType, checksum, metadata, countryCode = 'US', language = 'en' }) {
  return prisma.clinicalSourceDocument.upsert({
    where: { sourceId_externalId: { sourceId, externalId } },
    update: { checksum, metadata, sourceVersionId, licenseId },
    create: {
      id: deterministicId('cdoc', `${sourceId}:${externalId}`),
      sourceId,
      sourceVersionId,
      licenseId,
      externalId,
      title,
      documentType,
      language,
      countryCode,
      checksum,
      retrievedAt: new Date(),
      metadata,
    },
  });
}

export function emptyOpenFdaChunk() {
  return {
    ingredients: [],
    brands: [],
    manufacturers: [],
    dosageForms: [],
    products: [],
    productIngredients: [],
    productRoutes: [],
    identifiers: [],
    sourceRecords: [],
    crosswalkCandidates: [],
    recordsRead: 0,
    failedRecords: 0,
  };
}

export async function writeOpenFdaChunk(tx, slice) {
  const merged = emptyOpenFdaChunk();
  for (const item of slice) {
    for (const key of ['ingredients', 'brands', 'manufacturers', 'dosageForms', 'products', 'productIngredients', 'productRoutes', 'identifiers', 'sourceRecords', 'crosswalkCandidates']) {
      merged[key].push(...(item[key] ?? []));
    }
    merged.recordsRead += item.recordsRead ?? 0;
    merged.failedRecords += item.failedRecords ?? 0;
  }
  const counts = {};
  if (merged.ingredients.length) counts.ingredients = (await tx.activeIngredient.createMany({ data: merged.ingredients, skipDuplicates: true })).count;
  if (merged.brands.length) counts.brands = (await tx.drugBrand.createMany({ data: merged.brands, skipDuplicates: true })).count;
  if (merged.manufacturers.length) counts.manufacturers = (await tx.drugManufacturer.createMany({ data: merged.manufacturers, skipDuplicates: true })).count;
  if (merged.dosageForms.length) counts.dosageForms = (await tx.drugDosageForm.createMany({ data: merged.dosageForms, skipDuplicates: true })).count;
  if (merged.products.length) counts.products = (await tx.drugProduct.createMany({ data: merged.products, skipDuplicates: true })).count;
  if (merged.productIngredients.length) counts.productIngredients = (await tx.drugProductIngredient.createMany({ data: merged.productIngredients, skipDuplicates: true })).count;
  if (merged.productRoutes.length) counts.productRoutes = (await tx.drugProductRoute.createMany({ data: merged.productRoutes, skipDuplicates: true })).count;
  if (merged.identifiers.length) counts.identifiers = (await tx.sourceRecordIdentifier.createMany({ data: merged.identifiers, skipDuplicates: true })).count;
  if (merged.sourceRecords.length) counts.sourceRecords = (await tx.clinicalSourceRecord.createMany({ data: merged.sourceRecords, skipDuplicates: true })).count;
  if (merged.crosswalkCandidates.length) counts.crosswalkCandidates = (await tx.clinicalCrosswalkCandidate.createMany({ data: merged.crosswalkCandidates, skipDuplicates: true })).count;
  const planned = merged.ingredients.length + merged.brands.length + merged.manufacturers.length + merged.dosageForms.length + merged.products.length + merged.productIngredients.length + merged.productRoutes.length + merged.identifiers.length + merged.sourceRecords.length + merged.crosswalkCandidates.length;
  const created = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return {
    counts,
    recordsRead: merged.recordsRead,
    recordsCreated: created,
    recordsUpdated: 0,
    recordsSkipped: Math.max(0, planned - created),
    recordsFailed: merged.failedRecords,
  };
}

export async function streamOpenFdaImport(prisma, batch, zipPath, transformRecord, { stage, chunkSize = 250, label = stage } = {}) {
  const startIndex = Number(batch.summary?.checkpoints?.[stage] ?? 0);
  let processed = 0;
  let lastFlushed = startIndex;
  let buffer = [];
  const totals = { recordsRead: 0, created: {}, skipped: 0, failed: 0 };
  const addCounts = (counts) => {
    for (const [key, value] of Object.entries(counts)) totals.created[key] = (totals.created[key] ?? 0) + value;
  };

  const flush = async (endIndex) => {
    if (!buffer.length) {
      lastFlushed = endIndex;
      return;
    }
    const slice = buffer;
    buffer = [];
    const result = await prisma.$transaction(async (tx) => {
      const counts = await writeOpenFdaChunk(tx, slice);
      await updateBatchCheckpoint(tx, batch.id, {
        recordsRead: counts.recordsRead,
        recordsCreated: counts.recordsCreated,
        recordsUpdated: counts.recordsUpdated,
        recordsSkipped: counts.recordsSkipped,
        recordsFailed: counts.recordsFailed,
        summary: {
          checkpoints: { [stage]: endIndex },
          progress: { [stage]: endIndex },
        },
      });
      return counts;
    }, { timeout: 240000, maxWait: 30000 });
    addCounts(result.counts);
    totals.skipped += result.recordsSkipped;
    totals.failed += result.recordsFailed;
    lastFlushed = endIndex;
    if (label) process.stdout.write(`\r  ${label}: ${endIndex.toLocaleString('en-US')} records processed   `);
  };

  try {
    const parsed = await parseOpenFdaZip(zipPath, async (raw, recordIndex) => {
      if (recordIndex <= startIndex) return;
      processed += 1;
      let item;
      try {
        item = await transformRecord(raw, recordIndex);
      } catch (error) {
        item = {
          ...emptyOpenFdaChunk(),
          recordsRead: 1,
          failedRecords: 1,
          error: {
            severity: 'ERROR',
            entityType: 'OpenFDARecord',
            externalRecordId: `record-${recordIndex}`,
            errorCode: 'OPENFDA_RECORD_TRANSFORM_ERROR',
            message: error instanceof Error ? error.message : String(error),
            details: { recordIndex },
          },
        };
        // The error itself is recorded after the transaction to avoid mixing error rows
        // with the batch checkpoint update.
        item.__itemError = item.error;
        delete item.error;
      }
      if (item.__itemError) {
        const err = item.__itemError;
        delete item.__itemError;
        await recordImportError(prisma, batch.id, {
          severity: err.severity,
          entityType: err.entityType,
          externalRecordId: err.externalRecordId,
          errorCode: err.errorCode,
          message: err.message,
          details: err.details,
        });
      }
      if (item.recordsRead) totals.recordsRead += item.recordsRead;
      buffer.push(item);
      if (buffer.length >= chunkSize) await flush(recordIndex);
    });
    await flush(parsed.records);
    if (label) process.stdout.write('\n');
    return { parsed, processed, totals, lastFlushed, startIndex };
  } catch (error) {
    if (label) process.stdout.write('\n');
    throw error;
  }
}
