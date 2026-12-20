import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { nameMatchKey, parseCsv } from './parsers.mjs';
import {
  combinedInputChecksum,
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  finishBatch,
  getOrCreateBatch,
  recordImportError,
  updateBatchCheckpoint,
} from './pipeline.mjs';
import { loadIngredientResolver } from './entity-resolvers.mjs';
import { SOURCE_DEFINITIONS, discoverSourceFiles } from './source-definitions.mjs';

const REQUIRED_HEADERS = ['DDInterID_A', 'Drug_A', 'DDInterID_B', 'Drug_B', 'Level'];
const DDINTER_ID_PATTERN = /^DDInter(\d+)$/;

export const DDINTER_LEVEL_DICTIONARY = ['Unknown', 'Minor', 'Moderate', 'Major'];

export const DDINTER_ID_ENCODING = {
  format: 'DDInter<numeric-suffix>',
  explanation: 'Every supplied source drug identifier is DDInter followed by digits; indexes store only the integer suffix and reconstruct DDInter<number>.',
};

export const DDINTER_PAIR_INDEX_SCHEMA = {
  format: 'compact-numeric-array-v2',
  fields: ['sourceIdNumberA', 'sourceIdNumberB', 'levelCode', 'occurrences', 'fileMask'],
  sourceId: 'Integer suffix of the canonical source DDInter ID; reconstruct as DDInter<sourceIdNumber>.',
  levelCode: 'Index into metadata.levelDictionary (Unknown, Minor, Moderate, Major).',
  occurrences: 'Number of supplied CSV rows that collapsed into this unique unordered pair.',
  fileMask: 'Bitmask where bit n (1 << n) maps to F<n+1> in metadata.fileCodes.',
};

export const DDINTER_DRUG_DIRECTORY_SCHEMA = {
  format: 'numeric-id-indexed-array',
  entry: 'drugDirectory[sourceIdNumber] = [sourceDrugName, ingredientDictionaryIndex | null]; missing IDs are null.',
  ingredientMatch: 'A null second element means the source drug name did not match an active ingredient; it was not inferred.',
};

export const DDINTER_MATCHED_INDEX_SCHEMA = DDINTER_PAIR_INDEX_SCHEMA;
export const DDINTER_UNMATCHED_INDEX_SCHEMA = DDINTER_PAIR_INDEX_SCHEMA;

export function ddinterNumericId(value) {
  const text = String(value ?? '').trim();
  const match = DDINTER_ID_PATTERN.exec(text);
  if (!match) {
    throw new Error(`Unsupported DDInter identifier "${text}"; expected DDInter<digits> for compact restricted metadata indexing.`);
  }
  const numeric = Number(match[1]);
  if (!Number.isSafeInteger(numeric) || numeric <= 0) {
    throw new Error(`Invalid DDInter numeric identifier suffix in "${text}".`);
  }
  return numeric;
}

export function formatDdinterId(numeric) {
  return `DDInter${Number(numeric)}`;
}

export function ddinterLevelCode(level) {
  const index = DDINTER_LEVEL_DICTIONARY.indexOf(level);
  if (index < 0) throw new Error(`Unknown DDInter severity level: ${level}`);
  return index;
}

export function assertDdinterRestrictedLicense(license) {
  const restricted = license
    && license.useType === 'NON_COMMERCIAL'
    && license.commercialUse === 'PROHIBITED'
    && license.shareAlike === true;
  if (!restricted) {
    throw new Error('DDInter must remain licensed NON_COMMERCIAL with commercial use PROHIBITED and share-alike true; refusing to stage or promote records.');
  }
  return true;
}

// DDInter remains staging-only; this explicit policy is referenced by the
// medication-safety gate so its candidate metadata can never run operationally.
export const DDINTER_USE_POLICY = Object.freeze({
  operationalUseAllowed: false,
  promotionToDrugInteraction: false,
  stagedAsRows: 0,
  license: 'CC-BY-NC-SA-4.0',
  reason: 'Non-commercial share-alike source; staged metadata only, requires qualified review and separate compliant licensing before any operational use.',
});

export function assertDdinterOperationalUseBlocked() {
  if (DDINTER_USE_POLICY.operationalUseAllowed) {
    throw new Error('DDInter data cannot be used operationally under the supplied licence.');
  }
  return true;
}

export function canonicalDdinterPair(idA, drugA, idB, drugB) {
  const first = String(idA) <= String(idB)
    ? { id: String(idA).trim(), name: String(drugA).trim() }
    : { id: String(idB).trim(), name: String(drugB).trim() };
  const second = String(idA) <= String(idB)
    ? { id: String(idB).trim(), name: String(drugB).trim() }
    : { id: String(idA).trim(), name: String(drugA).trim() };
  return {
    key: `${first.id}\u0000${second.id}`,
    externalId: `${first.id}__${second.id}`,
    a: first,
    b: second,
  };
}

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

function normalizeLevel(value) {
  const level = String(value ?? '').trim();
  if (!level) return 'Unknown';
  const lower = level.toLowerCase();
  if (lower === 'minor') return 'Minor';
  if (lower === 'moderate') return 'Moderate';
  if (lower === 'major') return 'Major';
  if (lower === 'unknown') return 'Unknown';
  return level;
}

export async function importDdinter(prisma, { resume = false, retry = false, logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const csvFiles = files.ddinter;
  const checksum = await combinedInputChecksum(csvFiles);
  const checksumByPath = new Map(checksum.files.map((info) => [info.file, info]));
  const definition = SOURCE_DEFINITIONS.ddinter;
  const meta = await ensureSourceMetadata(prisma, definition, checksum.checksum);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: checksum.checksum,
    options: {
      source: 'ddinter',
      stagingOnly: true,
      promotionToDrugInteraction: false,
      storagePolicy: 'all unique candidate pairs retained in license-restricted source document metadata indexes; zero ClinicalImportStagedRecord rows and zero DrugInteraction promotions',
      license: definition.license.identifier,
    },
    resume,
    retry,
  });
  if (completed) {
    logger(`DDInter staging batch already completed (${batch.id}); no duplicate staging performed.`);
    return { batch, skipped: true };
  }

  try {
    assertDdinterRestrictedLicense(meta.license);

    logger('DDInter: parsing and deduplicating 8 CSV files (restricted metadata staging only, no promotion)');
    const pairMap = new Map();
    const drugById = new Map();
    const fileStats = {};
    const fileIndexByBase = new Map(csvFiles.map((file, index) => [path.basename(file), index]));
    let rawRows = 0;
    let malformedRows = 0;
    let duplicateRows = 0;
    let conflictingLevels = 0;
    let sourceDrugNameConflicts = 0;
    const severityCounts = {};
    const malformedExamples = [];

    for (const file of csvFiles) {
      const base = path.basename(file);
      let headers = null;
      let rowIndex = 0;
      let groupRows = 0;
      for await (const values of parseCsv(createReadStream(file))) {
        rowIndex += 1;
        if (!headers) {
          headers = values.map((value) => String(value ?? '').trim());
          const missing = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
          if (missing.length) throw new Error(`DDInter CSV ${base} is missing headers: ${missing.join(', ')}`);
          continue;
        }
        if (!values.some((value) => String(value ?? '').trim() !== '')) continue;
        rawRows += 1;
        groupRows += 1;
        const row = Object.fromEntries(headers.map((header, index) => [header, String(values[index] ?? '').trim()]));
        if (!row.DDInterID_A || !row.DDInterID_B || !row.Drug_A || !row.Drug_B) {
          malformedRows += 1;
          if (malformedExamples.length < 20) malformedExamples.push({ file: base, row: rowIndex, reason: 'missing ID or drug name' });
          continue;
        }
        let pair;
        try {
          pair = canonicalDdinterPair(row.DDInterID_A, row.Drug_A, row.DDInterID_B, row.Drug_B);
          pair.numericIdA = ddinterNumericId(pair.a.id);
          pair.numericIdB = ddinterNumericId(pair.b.id);
        } catch (error) {
          malformedRows += 1;
          if (malformedExamples.length < 20) {
            malformedExamples.push({ file: base, row: rowIndex, reason: error instanceof Error ? error.message : String(error) });
          }
          continue;
        }
        if (pair.a.id === pair.b.id) {
          malformedRows += 1;
          if (malformedExamples.length < 20) malformedExamples.push({ file: base, row: rowIndex, reason: 'same DDInter ID on both sides' });
          continue;
        }
        for (const side of [pair.a, pair.b]) {
          const existingDrug = drugById.get(side.id);
          if (existingDrug && existingDrug.name !== side.name) {
            sourceDrugNameConflicts += 1;
            if (malformedExamples.length < 20) {
              malformedExamples.push({ file: base, row: rowIndex, reason: `conflicting drug name for ${side.id}: "${existingDrug.name}" vs "${side.name}"` });
            }
          } else if (!existingDrug) {
            drugById.set(side.id, {
              id: side.id,
              numericId: side.id === pair.a.id ? pair.numericIdA : pair.numericIdB,
              name: side.name,
            });
          }
        }
        const level = normalizeLevel(row.Level);
        severityCounts[level] = (severityCounts[level] ?? 0) + 1;
        const existing = pairMap.get(pair.key);
        if (existing) {
          duplicateRows += 1;
          existing.occurrences += 1;
          if (!existing.files.includes(base)) existing.files.push(base);
          existing.levels[level] = (existing.levels[level] ?? 0) + 1;
          if (Object.keys(existing.levels).length > 1) conflictingLevels += 1;
        } else {
          pairMap.set(pair.key, {
            externalId: pair.externalId,
            numericIdA: pair.numericIdA,
            numericIdB: pair.numericIdB,
            idA: pair.a.id,
            nameA: pair.a.name,
            idB: pair.b.id,
            nameB: pair.b.name,
            level,
            levels: { [level]: 1 },
            occurrences: 1,
            files: [base],
            firstFile: base,
            firstRow: rowIndex,
          });
        }
      }
      fileStats[base] = { rows: groupRows };
    }

    const ingredientResolver = await loadIngredientResolver(prisma);
    const pairs = [...pairMap.values()];
    const ingredientDictionary = [];
    const ingredientIndexById = new Map();
    const ingredientIndex = (ingredientId) => {
      if (!ingredientId) return null;
      let index = ingredientIndexById.get(ingredientId);
      if (index === undefined) {
        index = ingredientDictionary.length;
        ingredientDictionary.push(ingredientId);
        ingredientIndexById.set(ingredientId, index);
      }
      return index;
    };

    const maxNumericDrugId = [...drugById.values()].reduce((max, drug) => Math.max(max, drug.numericId), 0);
    const drugDirectory = new Array(maxNumericDrugId + 1).fill(null);
    for (const drug of drugById.values()) {
      const nameMatch = ingredientResolver.match(drug.name);
      const ingredientId = nameMatch.ids.length === 1 ? nameMatch.ids[0] : null;
      drug.ingredientId = ingredientId;
      drug.ingredientIndex = ingredientIndex(ingredientId);
      drugDirectory[drug.numericId] = [drug.name, drug.ingredientIndex];
    }

    let bothMatched = 0;
    let oneMatched = 0;
    let noneMatched = 0;
    let unmatchedCount = 0;
    const matchedPairIndex = [];
    const unmatchedPairIndex = [];
    const conflictingLevelPairs = [];
    for (const pair of pairs) {
      const drugA = drugById.get(pair.idA);
      const drugB = drugById.get(pair.idB);
      const isMatched = Boolean(drugA?.ingredientId && drugB?.ingredientId);
      if (isMatched) bothMatched += 1;
      else {
        unmatchedCount += 1;
        if (drugA?.ingredientId || drugB?.ingredientId) oneMatched += 1;
        else noneMatched += 1;
      }
      const fileMask = pair.files.reduce(
        (mask, base) => mask | (1 << (fileIndexByBase.get(base) ?? 0)),
        0,
      );
      const entry = [
        pair.numericIdA,
        pair.numericIdB,
        ddinterLevelCode(pair.level),
        pair.occurrences,
        fileMask,
      ];
      if (isMatched) matchedPairIndex.push(entry);
      else unmatchedPairIndex.push(entry);
      if (Object.keys(pair.levels).length > 1) {
        conflictingLevelPairs.push([pair.numericIdA, pair.numericIdB, pair.levels]);
      }
    }

    const now = new Date();
    const fileCodes = Object.fromEntries(csvFiles.map((file, index) => [`F${index + 1}`, path.basename(file)]));
    const documentExternalId = 'ddinter_csv_bundle';
    const drugCount = drugById.size;
    const documentMetadata = {
      schemaVersion: 2,
      fileCount: csvFiles.length,
      fileCodes,
      fileBitmapSchema: 'fileMask bit n (1 << n) corresponds to fileCodes[F<n+1>]',
      files: csvFiles.map((file) => {
        const base = path.basename(file);
        const info = checksumByPath.get(file);
        return { file: base, rows: fileStats[base]?.rows ?? 0, sha256: info?.sha256 ?? null, sizeBytes: info?.sizeBytes ?? null };
      }),
      idEncoding: DDINTER_ID_ENCODING,
      levelDictionary: DDINTER_LEVEL_DICTIONARY,
      drugDirectorySchema: DDINTER_DRUG_DIRECTORY_SCHEMA,
      drugDirectory,
      drugCount,
      ingredientDictionary,
      matchedPairIndexSchema: DDINTER_MATCHED_INDEX_SCHEMA,
      matchedPairIndex,
      matchedPairCount: matchedPairIndex.length,
      unmatchedPairIndexSchema: DDINTER_UNMATCHED_INDEX_SCHEMA,
      unmatchedPairIndex,
      unmatchedPairCount: unmatchedPairIndex.length,
      conflictingLevelPairs,
      rawRows,
      uniquePairs: pairs.length,
      duplicateRows,
      malformedRows,
      sourceDrugNameConflicts,
      stagedAsRows: 0,
      bothIngredientMatchedPairs: bothMatched,
      oneSideMatchedPairs: oneMatched,
      unresolvedBothIngredientsPairs: noneMatched,
      totalIndexedPairs: matchedPairIndex.length + unmatchedPairIndex.length,
      stagingPolicy: 'All unique candidate pairs are retained only in license-restricted ClinicalSourceDocument.metadata indexes (matchedPairIndex and unmatchedPairIndex). Zero individual ClinicalImportStagedRecord rows are created and zero DrugInteraction rows are written to preserve database headroom for tests/users.',
      storagePolicy: 'LICENSE_RESTRICTED_DOCUMENT_METADATA_ONLY',
      licenseRestriction: {
        identifier: meta.license.identifier,
        useType: meta.license.useType,
        commercialUse: meta.license.commercialUse,
        shareAlike: meta.license.shareAlike,
        attributionRequired: meta.license.attributionRequired,
        redistribution: meta.license.redistribution,
        stagingOnly: true,
        promotionToDrugInteraction: false,
        storagePolicy: 'LICENSE_RESTRICTED_DOCUMENT_METADATA_ONLY',
      },
    };
    const doc = await prisma.clinicalSourceDocument.upsert({
      where: { sourceId_externalId: { sourceId: meta.source.id, externalId: documentExternalId } },
      update: {
        checksum: checksum.checksum,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        metadata: documentMetadata,
      },
      create: {
        id: deterministicId('cdoc', `${meta.source.id}:${documentExternalId}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: documentExternalId,
        title: 'DDInter drug-drug interaction candidate CSV bundle',
        documentType: 'DDINTER_CSV_BUNDLE',
        language: 'en',
        countryCode: null,
        checksum: checksum.checksum,
        retrievedAt: now,
        metadata: documentMetadata,
      },
    });

    const freshBatch = await prisma.clinicalImportBatch.findUnique({ where: { id: batch.id }, select: { summary: true } });
    const checkpointDone = Number(freshBatch?.summary?.checkpoints?.ddinter_candidate_index ?? 0) >= pairs.length;
    if (!checkpointDone) {
      await prisma.$transaction(async (tx) => {
        await updateBatchCheckpoint(tx, batch.id, {
          recordsRead: rawRows,
          recordsCreated: 0,
          recordsUpdated: 0,
          recordsSkipped: duplicateRows + malformedRows,
          recordsFailed: 0,
          summary: {
            checkpoints: { ddinter_candidate_index: pairs.length },
            stats: {
              metadataIndexedPairs: pairs.length,
              matchedPairsIndexed: matchedPairIndex.length,
              unmatchedPairsIndexed: unmatchedPairIndex.length,
              stagedRowsCreated: 0,
              sourceDocumentId: doc.id,
            },
          },
        });
      }, { timeout: 120000, maxWait: 30000 });
    }

    if (malformedRows > 0 || sourceDrugNameConflicts > 0) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DDInterInteractionCandidate',
        errorCode: 'DDINTER_ROW_MALFORMED',
        message: `${malformedRows} DDInter rows were malformed/unsupported and ${sourceDrugNameConflicts} source ID/name conflicts were observed; malformed rows were not indexed`,
        details: { count: malformedRows, sourceDrugNameConflicts, examples: malformedExamples },
      });
    }
    const errorCount = await prisma.clinicalImportError.count({ where: { batchId: batch.id, severity: 'ERROR' } });
    const finalSummary = {
      parsed: {
        files: csvFiles.length,
        rawRows,
        malformedRows,
        uniquePairs: pairs.length,
        duplicateRows,
        bothIngredientMatchedPairs: bothMatched,
        oneSideMatchedPairs: oneMatched,
        unresolvedBothIngredientsPairs: noneMatched,
        sourceDrugNameConflicts,
        severity: severityCounts,
      },
      staging: {
        entityType: 'DDInterInteractionCandidate',
        storagePolicy: 'LICENSE_RESTRICTED_DOCUMENT_METADATA_ONLY',
        sourceDocumentId: doc.id,
        matchedPairsIndexedInDocumentMetadata: matchedPairIndex.length,
        unmatchedPairsIndexedInDocumentMetadata: unmatchedPairIndex.length,
        totalPairsIndexedInDocumentMetadata: matchedPairIndex.length + unmatchedPairIndex.length,
        stagedAsRows: 0,
        stagedRowsByStatus: { UNMATCHED: 0 },
        conflictingSeverityPairs: conflictingLevelPairs.length,
        promotedToDrugInteraction: false,
        rowStagingPolicy: 'No individual ClinicalImportStagedRecord rows are created; all candidates remain in license-restricted document metadata to preserve database headroom for tests/users.',
      },
      licenseRestriction: {
        identifier: meta.license.identifier,
        useType: meta.license.useType,
        commercialUse: meta.license.commercialUse,
        redistribution: meta.license.redistribution,
        attributionRequired: meta.license.attributionRequired,
        shareAlike: meta.license.shareAlike,
        stagingOnly: true,
        promotionToDrugInteraction: false,
      },
      notes: [
        'DDInter is licensed CC BY-NC-SA 4.0 (non-commercial, attribution and share-alike). Records remain license-restricted and are never promoted to canonical clinical truth.',
        'No DDInter rows are promoted to DrugInteraction, Medication Safety, CDS rules, or any commercial catalog.',
        'Duplicate rows were collapsed by unordered DDInter ID pair; source row counts, occurrences, and file masks remain in the batch summary and document metadata.',
        'All 160k unique candidate pairs are retained only as compact numeric arrays in the license-restricted DDInter source document metadata (matchedPairIndex and unmatchedPairIndex, with drugDirectory and ingredientDictionary). No ClinicalImportStagedRecord rows are created, to preserve 70 MB database headroom in the 500 MB quota.',
        'Unmatched pairs remain explicitly inspectable in unmatchedPairIndex with null ingredient matches in drugDirectory; missing ingredient mappings were not inferred.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`DDInter restricted metadata staging finished: ${finished.status} (${matchedPairIndex.length.toLocaleString('en-US')} matched + ${unmatchedPairIndex.length.toLocaleString('en-US')} unmatched pairs indexed; 0 row staging rows; zero DrugInteraction promotions)`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
