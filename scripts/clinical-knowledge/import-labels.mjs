import path from 'node:path';
import { createHash } from 'node:crypto';
import { nameMatchKey } from './parsers.mjs';
import {
  combinedInputChecksum,
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  finishBatch,
  getOrCreateBatch,
  updateBatchCheckpoint,
} from './pipeline.mjs';
import { SOURCE_DEFINITIONS, discoverSourceFiles } from './source-definitions.mjs';
import { parseOpenFdaZip, upsertOpenFdaDocument } from './openfda-common.mjs';

export const LABEL_TEXT_SAMPLE_EVERY_NTH = 200;
export const LABEL_TEXT_SAMPLE_MAX_PER_PART = 10;
export const LABEL_WRITE_BUFFER_SIZE = 1000;

export const SELECTED_LABEL_SECTIONS = [
  ['boxed_warning', 'Boxed Warning'],
  ['indications_and_usage', 'Indications and Usage'],
  ['dosage_and_administration', 'Dosage and Administration'],
  ['dosage_forms_and_strengths', 'Dosage Forms and Strengths'],
  ['contraindications', 'Contraindications'],
  ['warnings', 'Warnings'],
  ['warnings_and_cautions', 'Warnings and Cautions'],
  ['precautions', 'Precautions'],
  ['adverse_reactions', 'Adverse Reactions'],
  ['drug_interactions', 'Drug Interactions'],
  ['drug_and_or_laboratory_test_interactions', 'Drug and/or Laboratory Test Interactions'],
  ['pregnancy', 'Pregnancy'],
  ['lactation', 'Lactation'],
  ['nursing_mothers', 'Nursing Mothers'],
  ['pediatric_use', 'Pediatric Use'],
  ['geriatric_use', 'Geriatric Use'],
  ['use_in_specific_populations', 'Use in Specific Populations'],
  ['renal_impairment', 'Renal Impairment'],
  ['hepatic_impairment', 'Hepatic Impairment'],
  ['drug_abuse_and_dependence', 'Drug Abuse and Dependence'],
  ['overdosage', 'Overdosage'],
];

// Dense array in source record order; implicit 1-based recordIndex = position + 1.
// Each entry is [rowId, setId, effectiveTime, version]. UUIDs are compacted with a
// leading "~" followed by base64url of their 16 raw bytes (23 chars instead of 36).
export const LABEL_INDEX_FIELDS = ['rowId', 'setId', 'effectiveTime', 'version'];
export const LABEL_INDEX_SCHEMA = {
  format: 'dense-array-v2',
  fields: LABEL_INDEX_FIELDS,
  recordIndex: 'implicit 1-based position in labelIndex',
  uuidEncoding: 'UUID strings are stored as "~" + base64url(16 raw bytes); non-UUID strings remain raw; null preserved',
  sampling: 'sampled label records are also stored as ClinicalSourceRecord rows with safetySectionCount in record metadata',
};

export function encodeCompactUuid(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).slice(0, 128);
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text)) {
    return `~${Buffer.from(text.replace(/-/g, ''), 'hex').toString('base64url')}`;
  }
  return text;
}

export function decodeCompactUuid(value) {
  if (value === null || value === undefined) return null;
  const text = String(value);
  if (!text.startsWith('~') || text.length !== 23) return text;
  const hex = Buffer.from(text.slice(1), 'base64url').toString('hex');
  if (hex.length !== 32) return text;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function sectionText(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value
      .map((part) => (typeof part === 'string' ? part.trim() : part === null || part === undefined ? '' : String(part).trim()))
      .filter(Boolean)
      .join('\n\n')
      .trim();
  }
  if (typeof value === 'string') return value.trim();
  return String(value).trim();
}

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

function countAvailableSections(raw) {
  let count = 0;
  for (const [code] of SELECTED_LABEL_SECTIONS) {
    if (sectionText(raw[code])) count += 1;
  }
  return count;
}

function stringOrNull(value, maxLength = 128) {
  if (value === null || value === undefined) return null;
  return String(value).slice(0, maxLength);
}

export function compactLabelMetadata(raw) {
  const row = typeof raw === 'object' && raw ? raw : {};
  return [
    encodeCompactUuid(row.id),
    encodeCompactUuid(row.set_id),
    stringOrNull(row.effective_time, 64),
    stringOrNull(row.version, 64),
  ];
}

export function extractLabelSections(raw) {
  const sections = [];
  let order = 0;
  for (const [code, title] of SELECTED_LABEL_SECTIONS) {
    const content = sectionText(raw[code]);
    if (!content) continue;
    sections.push({ sectionCode: code, sectionTitle: title, content, order });
    order += 1;
  }
  return sections;
}

export const LABEL_FALLBACK_MAX_CHARS = 20000;

export function labelPriority(raw) {
  const has = (code) => sectionText(raw?.[code]).length > 0;
  let score = 100;
  if (has('boxed_warning')) score -= 50;
  if (has('contraindications')) score -= 25;
  if (has('drug_interactions')) score -= 20;
  if (has('dosage_and_administration')) score -= 15;
  if (has('pregnancy') || has('renal_impairment') || has('hepatic_impairment')) score -= 10;
  return Math.max(1, score);
}

// Structured extraction keeps every recognised section and records a bounded raw
// fallback with an explicit reason when no selected section can be structured.
export function extractLabelSectionsDetailed(raw) {
  const sections = extractLabelSections(raw);
  const missingSelectedSections = [];
  for (const [code] of SELECTED_LABEL_SECTIONS) {
    if (!sections.some((section) => section.sectionCode === code)) missingSelectedSections.push(code);
  }
  let fallback = null;
  if (!sections.length) {
    let serialized = '';
    try {
      serialized = JSON.stringify(raw ?? {});
    } catch {
      serialized = String(raw ?? '');
    }
    const content = serialized.trim();
    if (content && content !== '{}') {
      const rawSection = {
        sectionCode: 'RAW_LABEL_TEXT',
        sectionTitle: 'Raw label fallback',
        content: content.length > LABEL_FALLBACK_MAX_CHARS ? content.slice(0, LABEL_FALLBACK_MAX_CHARS) : content,
        order: 0,
        isRawFallback: true,
        extractionReason: 'NO_SELECTED_STRUCTURED_SECTIONS',
        truncated: content.length > LABEL_FALLBACK_MAX_CHARS,
      };
      sections.push(rawSection);
      fallback = rawSection;
    }
  }
  return {
    sections,
    missingSelectedSections,
    fallback,
    structuredSectionCount: fallback ? 0 : sections.length,
    priority: labelPriority(raw ?? {}),
  };
}

export async function importLabels(prisma, { resume = false, retry = false, logger = console.log, sampleEveryNth = LABEL_TEXT_SAMPLE_EVERY_NTH, sampleMaxPerPart = LABEL_TEXT_SAMPLE_MAX_PER_PART } = {}) {
  const files = await discoverSourceFiles();
  const labelFiles = files.labels;
  const checksum = await combinedInputChecksum(labelFiles);
  const checksumByPath = new Map(checksum.files.map((file) => [file.file, file]));
  const definition = SOURCE_DEFINITIONS.labels;
  const meta = await ensureSourceMetadata(prisma, definition, checksum.checksum);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: checksum.checksum,
    options: {
      source: 'labels',
      partitions: labelFiles.length,
      storagePolicy: 'every label has identity metadata in the partition document index; deterministic sample of labels is stored as ClinicalSourceRecord with selected safety sections',
      textSampling: {
        policy: 'deterministic systematic sample (record index modulo N equals 1), capped per partition',
        everyNth: sampleEveryNth,
        maxPerPartition: sampleMaxPerPart,
        selectedSections: SELECTED_LABEL_SECTIONS.map(([code]) => code),
      },
    },
    resume,
    retry,
  });
  if (completed) {
    logger(`Drug labels batch already completed (${batch.id}); no duplicate import performed.`);
    return { batch, skipped: true };
  }
  if (meta.license.useType === 'NON_COMMERCIAL' || meta.license.commercialUse === 'PROHIBITED') {
    throw new Error('Drug labels license unexpectedly marked restricted; refusing canonical import.');
  }

  try {
    const freshBatch = await prisma.clinicalImportBatch.findUnique({ where: { id: batch.id }, select: { summary: true } });
    const initialSummary = freshBatch?.summary ?? {};
    const donePartitions = new Map(Object.entries(initialSummary.donePartitions ?? {}));
    const partitionResults = { ...(initialSummary.partitions ?? {}) };

    for (let index = 0; index < labelFiles.length; index += 1) {
      const file = labelFiles[index];
      const partName = path.basename(file);
      const info = checksumByPath.get(file);
      if (donePartitions.has(partName)) {
        logger(`Drug labels partition ${index + 1}/${labelFiles.length} already indexed (${file}); skipping.`);
        continue;
      }
      const doc = await upsertOpenFdaDocument(prisma, {
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: partName,
        title: `openFDA Drug Labeling snapshot (partition ${index + 1} of ${labelFiles.length})`,
        documentType: 'OPENFDA_DRUG_LABEL_JSON_PARTITION',
        checksum: info?.sha256 ?? null,
        metadata: {
          file: partName,
          sizeBytes: info?.sizeBytes ?? null,
          md5: info?.md5 ?? null,
          partition: index + 1,
          of: labelFiles.length,
          labelIndexSchema: LABEL_INDEX_SCHEMA,
          textSampling: {
            policy: 'deterministic systematic sample, capped per partition',
            everyNth: sampleEveryNth,
            maxPerPartition: sampleMaxPerPart,
          },
        },
      });

      const latest = await prisma.clinicalImportBatch.findUnique({ where: { id: batch.id }, select: { summary: true } });
      const checkpointKey = `labels:${partName}`;
      const startIndex = Number(latest?.summary?.checkpoints?.[checkpointKey] ?? 0);
      logger(`Drug labels partition ${index + 1}/${labelFiles.length}: ${partName}${startIndex ? ` (resume after record ${startIndex.toLocaleString('en-US')})` : ''}`);
      const now = new Date();
      const labelIndexEntries = [];
      let buffered = [];
      let rawSinceFlush = 0;
      let rawRowsNewThisRun = 0;
      let sampledLabels = 0;
      let sampledChars = 0;
      let sectionsInSample = 0;
      let sampleCandidatesEmpty = 0;
      let rawFallbackLabels = 0;
      let recordsInsertedThisRun = 0;
      let sectionsInsertedThisRun = 0;
      const partTotals = { records: 0, sampledLabels: 0, sections: 0, sampledChars: 0 };

      const flush = async (checkpointIndex) => {
        if (!rawSinceFlush && !buffered.length) return;
        const slice = buffered;
        buffered = [];
        const rawCount = rawSinceFlush;
        rawSinceFlush = 0;
        const records = slice.flatMap((item) => item.records);
        const sections = slice.flatMap((item) => item.sections);
        const result = await prisma.$transaction(async (tx) => {
          const recordResult = records.length
            ? await tx.clinicalSourceRecord.createMany({ data: records, skipDuplicates: true })
            : { count: 0 };
          let sectionCount = 0;
          if (sections.length) {
            const sectionResult = await tx.clinicalSourceDocumentSection.createMany({ data: sections, skipDuplicates: true });
            sectionCount = sectionResult.count;
          }
          await updateBatchCheckpoint(tx, batch.id, {
            recordsRead: rawCount,
            recordsCreated: recordResult.count + sectionCount,
            recordsUpdated: 0,
            recordsSkipped: Math.max(0, rawCount - recordResult.count) + Math.max(0, sections.length - sectionCount),
            recordsFailed: 0,
            summary: {
              checkpoints: { [checkpointKey]: checkpointIndex },
              stats: {
                labelMetadataIndexed: labelIndexEntries.length,
                sampledSourceRecordsStored: recordResult.count,
                labelSectionsInserted: sectionCount,
                partitionsCompleted: donePartitions.size,
              },
            },
          });
          return { records: recordResult.count, sections: sectionCount };
        }, { timeout: 240000, maxWait: 30000 });
        recordsInsertedThisRun += result.records;
        sectionsInsertedThisRun += result.sections;
        process.stdout.write(`\r  drug labels ${index + 1}/${labelFiles.length} [${partName}]: ${checkpointIndex.toLocaleString('en-US')} records scanned   `);
      };

      const parsed = await parseOpenFdaZip(file, async (raw, recordIndex) => {
        const row = typeof raw === 'object' && raw ? raw : {};
        const safetySectionCount = countAvailableSections(row);
        const candidate = (recordIndex - 1) % sampleEveryNth === 0 && sampledLabels < sampleMaxPerPart;
        let extracted = [];
        let extractionDetail = null;
        let isSampled = false;
        if (candidate) {
          extractionDetail = extractLabelSectionsDetailed(row);
          extracted = extractionDetail.sections;
          if (extracted.length) {
            isSampled = true;
            sampledLabels += 1;
            if (extractionDetail.fallback) rawFallbackLabels += 1;
            sampledChars += extracted.reduce((sum, section) => sum + section.content.length, 0);
            sectionsInSample += extracted.length;
          } else {
            sampleCandidatesEmpty += 1;
          }
        }
        labelIndexEntries.push(compactLabelMetadata(row));
        if (recordIndex <= startIndex) return;

        rawRowsNewThisRun += 1;
        rawSinceFlush += 1;
        if (isSampled) {
          const externalId = String(row.set_id ?? row.id ?? '').trim() || `record-${recordIndex}`;
          const recordId = deterministicId('csrec', `${doc.id}:${externalId}`);
          const sourceLocator = `${partName}:row:${recordIndex}`;
          const sections = extracted.map((section) => ({
            id: deterministicId('cssec', `${recordId}:${section.sectionCode}`),
            sourceRecordId: recordId,
            sectionCode: section.sectionCode,
            sectionTitle: section.sectionTitle,
            content: section.content,
            language: 'en',
            pageNumber: null,
            paragraphIndex: null,
            sourceLocator,
            sectionOrder: section.order,
            checksum: sha256(section.content),
            rtl: false,
            isRawFallback: Boolean(section.isRawFallback),
            extractionReason: section.extractionReason ?? null,
            createdAt: now,
          }));
          const record = {
            id: recordId,
            sourceDocumentId: doc.id,
            externalId,
            recordType: 'OPENFDA_DRUG_LABEL',
            sourceLocator,
            sourceUrl: definition.sourceUrl,
            recordChecksum: null,
            metadata: {
              rowId: typeof row.id === 'string' ? row.id : stringOrNull(row.id),
              effectiveTime: typeof row.effective_time === 'string' ? row.effective_time : stringOrNull(row.effective_time, 64),
              version: row.version ?? null,
              sourceVersion: meta.version.version,
              recordIndex,
              priority: extractionDetail.priority,
              safetySectionCount,
              sampleEveryNth,
              sampleMaxPerPart,
              sampled: true,
              processingStatus: extractionDetail.fallback ? 'RAW_FALLBACK' : 'STRUCTURED',
              structuredSectionCount: extractionDetail.structuredSectionCount,
              missingSelectedSections: extractionDetail.missingSelectedSections,
              rawFallback: Boolean(extractionDetail.fallback),
              extractionReason: extractionDetail.fallback?.extractionReason ?? null,
            },
            processingStatus: extractionDetail.fallback ? 'RAW_FALLBACK' : 'STRUCTURED',
            ocrNeeded: false,
            extractionReason: extractionDetail.fallback?.extractionReason ?? null,
            priority: extractionDetail.priority,
            processedAt: now,
            reviewStatus: 'PENDING_REVIEW',
            importedAt: now,
            createdAt: now,
            updatedAt: now,
          };
          buffered.push({ records: [record], sections });
        }
        if (rawSinceFlush >= LABEL_WRITE_BUFFER_SIZE) await flush(recordIndex);
      });
      await flush(parsed.records);
      if (parsed.malformed) {
        throw new Error(`Drug label partition ${partName} had ${parsed.malformed} malformed records`);
      }
      const stored = await prisma.clinicalSourceRecord.count({ where: { sourceDocumentId: doc.id, recordType: 'OPENFDA_DRUG_LABEL' } });
      const storedSections = await prisma.clinicalSourceDocumentSection.count({ where: { sourceRecord: { sourceDocumentId: doc.id } } });
      partTotals.records = parsed.records;
      partTotals.metadataIndexed = labelIndexEntries.length;
      partTotals.sampledLabels = sampledLabels;
      partTotals.sections = storedSections;
      partTotals.sampledChars = sampledChars;
      partTotals.sampleCandidatesEmpty = sampleCandidatesEmpty;
      partTotals.rawFallbackLabels = rawFallbackLabels;
      partTotals.storedSourceRecords = stored;
      partTotals.recordsScannedThisRun = rawRowsNewThisRun;
      partTotals.recordsStoredThisRun = recordsInsertedThisRun;
      partTotals.sectionsStoredThisRun = sectionsInsertedThisRun;
      partTotals.sectionsInSample = sectionsInSample;
      partitionResults[partName] = partTotals;
      await upsertOpenFdaDocument(prisma, {
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: partName,
        title: `openFDA Drug Labeling snapshot (partition ${index + 1} of ${labelFiles.length})`,
        documentType: 'OPENFDA_DRUG_LABEL_JSON_PARTITION',
        checksum: info?.sha256 ?? null,
        metadata: {
          file: partName,
          sizeBytes: info?.sizeBytes ?? null,
          md5: info?.md5 ?? null,
          partition: index + 1,
          of: labelFiles.length,
          recordsMetadataIndexed: parsed.records,
          labelIndexSchema: LABEL_INDEX_SCHEMA,
          labelIndex: labelIndexEntries,
          sampledSourceRecords: stored,
          sampledLabels,
          sectionsStored: storedSections,
          sampledCharacters: sampledChars,
          sampleCandidatesEmpty,
          textSampling: { policy: 'deterministic systematic sample, capped per partition', everyNth: sampleEveryNth, maxPerPartition: sampleMaxPerPart },
        },
      });
      const partDoneCount = donePartitions.size + 1;
      donePartitions.set(partName, parsed.records);
      await prisma.$transaction(async (tx) => {
        await updateBatchCheckpoint(tx, batch.id, {
          summary: {
            checkpoints: { [checkpointKey]: parsed.records },
            donePartitions: { [partName]: parsed.records },
            partitions: { [partName]: partTotals },
            stats: { partitionsCompleted: partDoneCount },
          },
        });
      }, { timeout: 120000, maxWait: 30000 });
      process.stdout.write('\n');
      logger(`  ${partName}: metadata-indexed ${parsed.records.toLocaleString('en-US')} labels; stored ${stored.toLocaleString('en-US')} sampled source records with ${storedSections.toLocaleString('en-US')} safety sections`);
    }

    const allParts = Object.values(partitionResults);
    const totals = {
      recordsIndexedMetadata: allParts.reduce((sum, part) => sum + Number(part.records ?? part.metadataIndexed ?? 0), 0),
      storedSourceRecords: allParts.reduce((sum, part) => sum + Number(part.storedSourceRecords ?? 0), 0),
      sampledLabels: allParts.reduce((sum, part) => sum + Number(part.sampledLabels ?? 0), 0),
      sectionsInserted: allParts.reduce((sum, part) => sum + Number(part.sections ?? 0), 0),
      sampledCharacters: allParts.reduce((sum, part) => sum + Number(part.sampledChars ?? 0), 0),
      emptySampleCandidates: allParts.reduce((sum, part) => sum + Number(part.sampleCandidatesEmpty ?? 0), 0),
      rawFallbackLabels: allParts.reduce((sum, part) => sum + Number(part.rawFallbackLabels ?? 0), 0),
    };
    const errorCount = await prisma.clinicalImportError.count({ where: { batchId: batch.id, severity: 'ERROR' } });
    const finalSummary = {
      parsed: { rawRecords: totals.recordsIndexedMetadata, partitions: labelFiles.length },
      partitions: partitionResults,
      stats: {
        ...totals,
        storedLabelTextPolicy: 'identity metadata index for every label in the partition document metadata; deterministic bounded sample stored as ClinicalSourceRecord with selected safety sections',
        notStored: 'full text for all supplied labels and per-label ClinicalSourceRecord rows outside the bounded sample are intentionally not stored in this development database to remain within storage limits',
      },
      notes: [
        `All supplied openFDA label rows are counted and carry compact identity metadata in their partition document metadata (labelIndex format ${LABEL_INDEX_SCHEMA.format}: implicit 1-based recordIndex, fields ${LABEL_INDEX_FIELDS.join(', ')}).`,
        'Full selected safety section text and ClinicalSourceRecord rows are stored only for a deterministic bounded sample per source partition to keep the development database within storage limits; unsampled label text remains in the source archives and is not claimed to be stored.',
        `Sampling uses record index modulo ${sampleEveryNth} (starting at record 1) up to ${sampleMaxPerPart} labels per partition; each sampled label stores prioritised safety sections, provenance (source version, effective date, label version, partition row locator), and pending-review status.`,
        'Labels with no extractable selected structured section are retained as a bounded RAW_LABEL_TEXT fallback with an explicit extraction reason; OCR is not needed for these JSON labels.',
        'Label text is US FDA labeling, not Yemen-specific guidance, and remains unapproved (PENDING_REVIEW) pending qualified clinical review.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`Drug labels import finished: ${finished.status}`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
