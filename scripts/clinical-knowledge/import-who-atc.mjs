import { createHash } from 'node:crypto';
import path from 'node:path';
import { listZipEntries, readZipEntry } from './archive.mjs';
import { parseXlsxSharedStrings, parseXlsxWorksheet, xmlDecode } from './parsers.mjs';
import {
  deterministicId,
  ensureSourceMetadata,
  failBatch,
  fileHashes,
  finishBatch,
  getOrCreateBatch,
  recordImportError,
  updateBatchCheckpoint,
} from './pipeline.mjs';
import { SOURCE_DEFINITIONS, discoverSourceFiles } from './source-definitions.mjs';

export function normalizeAtcCode(raw) {
  return String(raw ?? '')
    .replace(/[\u200b-\u200f\u2060\ufeff\s]/g, '')
    .trim()
    .toUpperCase();
}

export function atcLevel(code) {
  const normalized = normalizeAtcCode(code);
  if (/^[A-Z]$/.test(normalized)) return 1;
  if (/^[A-Z]\d{2}$/.test(normalized)) return 2;
  if (/^[A-Z]\d{2}[A-Z]$/.test(normalized)) return 3;
  if (/^[A-Z]\d{2}[A-Z]{2}$/.test(normalized)) return 4;
  if (/^[A-Z]\d{2}[A-Z]{2}\d{2}$/.test(normalized)) return 5;
  return null;
}

export function assertWhoAtcRestrictedLicense(license) {
  const restricted = license
    && license.useType === 'NON_COMMERCIAL'
    && license.commercialUse === 'PROHIBITED';
  if (!restricted) {
    throw new Error('WHO ATC/DDD 2026 update workbook must remain NON_COMMERCIAL with commercial use PROHIBITED; refusing import.');
  }
  return true;
}

// Technical barrier: WHO ATC/DDD workbook data stays staging/reference-only
// and cannot be promoted to operational medication-safety rules.
export const WHO_ATC_USE_POLICY = Object.freeze({
  operationalUseAllowed: false,
  parentHierarchyInferred: false,
  sourceOnly: 'supplied update workbook',
  reason: 'WHOCC ATC/DDD 2026 terms are non-commercial and prohibit manipulation; workbook provides update rows only, not a complete hierarchy.',
});

export function assertWhoAtcOperationalUseBlocked() {
  if (WHO_ATC_USE_POLICY.operationalUseAllowed) {
    throw new Error('WHO ATC/DDD data cannot be used operationally under the supplied licence.');
  }
  return true;
}

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

function cleanCell(value) {
  return String(value ?? '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();
}

function rowHasContent(row) {
  return row.some((cell) => cleanCell(cell) !== '');
}

export async function readAtcWorkbook(filePath) {
  const entries = await listZipEntries(filePath);
  const entryByName = new Map(entries.map((entry) => [entry.name, entry]));
  const workbookEntry = entryByName.get('xl/workbook.xml');
  const relsEntry = entryByName.get('xl/_rels/workbook.xml.rels');
  if (!workbookEntry || !relsEntry) throw new Error('ATC workbook is missing workbook.xml or its relationships');
  const workbookXml = (await readZipEntry(filePath, workbookEntry)).toString('utf8');
  const relsXml = (await readZipEntry(filePath, relsEntry)).toString('utf8');
  const sharedEntry = entryByName.get('xl/sharedStrings.xml');
  const sharedStrings = sharedEntry
    ? parseXlsxSharedStrings((await readZipEntry(filePath, sharedEntry)).toString('utf8'))
    : [];

  const relTargets = new Map();
  for (const match of relsXml.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const attrs = match[1];
    const id = attrs.match(/\bId="([^"]+)"/)?.[1];
    const target = attrs.match(/\bTarget="([^"]+)"/)?.[1];
    if (!id || !target) continue;
    let normalized = target.replace(/^\/+/, '');
    if (!normalized.startsWith('xl/')) normalized = `xl/${normalized}`;
    relTargets.set(id, normalized);
  }

  const sheetTags = [...workbookXml.matchAll(/<sheet\b([^>]*?)\/?>/g)].map((match) => match[1]);
  if (!sheetTags.length) throw new Error('ATC workbook has no worksheet declarations');
  const sheets = [];
  let sheetIndex = 0;
  for (const attrs of sheetTags) {
    sheetIndex += 1;
    const rawName = attrs.match(/\bname="([^"]*)"/)?.[1] ?? `Sheet${sheetIndex}`;
    const name = xmlDecode(rawName);
    const relId = attrs.match(/\br:id="([^"]+)"/)?.[1] ?? attrs.match(/\bid="([^"]+)"/)?.[1];
    const target = relId ? relTargets.get(relId) : null;
    const entry = (target && (entryByName.get(target) ?? entries.find((candidate) => candidate.name.endsWith(`/${target}`) || candidate.name === target)))
      ?? entries.find((candidate) => new RegExp(`^xl/worksheets/sheet${sheetIndex}\\.xml$`).test(candidate.name));
    if (!entry) throw new Error(`ATC workbook worksheet entry not found for sheet ${name} (${target ?? 'unknown'})`);
    const xml = (await readZipEntry(filePath, entry)).toString('utf8');
    const parsedRows = parseXlsxWorksheet(xml, sharedStrings)
      .map((row) => row.map(cleanCell))
      .filter(rowHasContent);
    const header = parsedRows[0] ?? [];
    const dataRows = parsedRows.slice(1).map((values, index) => ({ rowNumber: index + 1, values }));
    sheets.push({ index: sheetIndex, name, entryName: entry.name, header, rows: dataRows });
  }
  return { entries, sheets, sheetCount: sheets.length };
}

export async function importWhoAtc(prisma, { resume = false, retry = false, logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const workbookPath = files.atcWorkbook;
  const fileInfo = await fileHashes(workbookPath);
  const definition = SOURCE_DEFINITIONS['who-atc'];
  const meta = await ensureSourceMetadata(prisma, definition, fileInfo.sha256);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: fileInfo.sha256,
    options: {
      source: 'who-atc',
      updateOnlyFile: true,
      parentInference: false,
      license: definition.license.identifier,
    },
    resume,
    retry,
  });
  if (completed) {
    logger(`WHO ATC workbook batch already completed (${batch.id}); no duplicate import performed.`);
    return { batch, skipped: true };
  }

  try {
    assertWhoAtcRestrictedLicense(meta.license);

    logger('WHO ATC/DDD 2026: parsing update workbook (update-only; no parent inference)');
    const workbook = await readAtcWorkbook(workbookPath);
    const now = new Date();
    const classificationRows = [];
    const sourceRecordRows = [];
    const stagedRows = [];
    const sheetStats = [];
    const warnings = [];
    const invalidSheet1Codes = [];
    const duplicateSheet1Codes = [];
    const seenSheet1Codes = new Set();
    const levels = {};
    const recordIdByExternalId = new Map();

    for (const sheet of workbook.sheets) {
      sheetStats.push({
        index: sheet.index,
        name: sheet.name,
        entryName: sheet.entryName,
        dataRows: sheet.rows.length,
        header: sheet.header,
      });
      const isNewAtcSheet = sheet.index === 1;
      for (const { rowNumber, values } of sheet.rows) {
        const rowObject = Object.fromEntries(sheet.header.map((header, column) => [header, values[column] ?? '']));
        const recordExternalId = `${sheet.name}:row:${rowNumber}`;
        const sourceRecordId = deterministicId('csrec', `${meta.source.id}:${sheet.name}:row:${rowNumber}`);
        recordIdByExternalId.set(recordExternalId, sourceRecordId);
        const metadata = {
          sheetIndex: sheet.index,
          sheetName: sheet.name,
          sheetEntry: sheet.entryName,
          rowNumber,
          header: sheet.header,
          values,
        };
        sourceRecordRows.push({
          id: sourceRecordId,
          sourceDocumentId: '',
          externalId: recordExternalId,
          recordType: 'WHO_ATC_WORKBOOK_ROW',
          sourceLocator: `${sheet.entryName}!row:${rowNumber + 1}`,
          sourceUrl: definition.sourceUrl,
          recordChecksum: sha256(JSON.stringify(metadata)),
          metadata,
          reviewStatus: isNewAtcSheet ? 'IMPORTED' : 'PENDING_REVIEW',
          importedAt: now,
          createdAt: now,
          updatedAt: now,
        });

        if (isNewAtcSheet) {
          const code = normalizeAtcCode(rowObject['New ATC code']);
          const name = cleanCell(rowObject['Substance name']);
          if (!code || !name) {
            warnings.push({ sheet: sheet.name, rowNumber, reason: 'missing code or substance name' });
            continue;
          }
          const level = atcLevel(code);
          if (!level) {
            invalidSheet1Codes.push({ rowNumber, code, name });
            continue;
          }
          if (seenSheet1Codes.has(code)) {
            duplicateSheet1Codes.push({ rowNumber, code });
            continue;
          }
          seenSheet1Codes.add(code);
          levels[String(level)] = (levels[String(level)] ?? 0) + 1;
          classificationRows.push({
            id: deterministicId('atc_cls', `${definition.key}:${code}`),
            sourceVersionId: meta.version.id,
            system: 'ATC',
            code,
            name,
            level,
            parentId: null,
            validFrom: null,
            validUntil: null,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          const normalizedData = {
            sheetIndex: sheet.index,
            sheetName: sheet.name,
            header: sheet.header,
            values,
            updateOnly: true,
            license: definition.license.identifier,
          };
          stagedRows.push({
            id: deterministicId('stage', `${batch.id}:WHO_ATC_WORKBOOK_ROW:${recordExternalId}`),
            batchId: batch.id,
            entityType: 'WHO_ATC_WORKBOOK_ROW',
            externalRecordId: recordExternalId,
            sourceLocator: `${sheet.entryName}!row:${rowNumber + 1}`,
            recordChecksum: sha256(JSON.stringify(normalizedData)),
            normalizedData,
            status: 'STAGED',
            errorCode: null,
            errorMessage: null,
            attempts: 1,
          });
        }
      }
    }

    const documentExternalId = path.basename(workbookPath);
    const documentMetadata = {
      sheetCount: workbook.sheetCount,
      sheets: sheetStats,
      classificationsCreated: classificationRows.length,
      classificationsByLevel: levels,
      stagedUpdateRows: stagedRows.length,
      sourceRows: sourceRecordRows.length,
      invalidSheet1Codes,
      duplicateSheet1Codes,
      warnings,
      updateOnlyFile: true,
      parentInference: 'not performed; all DrugClassification.parentId values remain null',
      sourceVerificationStatus: meta.source.verificationStatus,
      licenseRestriction: {
        identifier: meta.license.identifier,
        useType: meta.license.useType,
        commercialUse: meta.license.commercialUse,
        redistribution: meta.license.redistribution,
        attributionRequired: meta.license.attributionRequired,
      },
    };
    const doc = await prisma.clinicalSourceDocument.upsert({
      where: { sourceId_externalId: { sourceId: meta.source.id, externalId: documentExternalId } },
      update: {
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        checksum: fileInfo.sha256,
        metadata: documentMetadata,
      },
      create: {
        id: deterministicId('cdoc', `${meta.source.id}:${documentExternalId}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: documentExternalId,
        title: 'WHO ATC/DDD 2026 new codes and alterations workbook',
        documentType: 'WHO_ATC_DDD_2026_XLSX',
        language: 'en',
        countryCode: null,
        checksum: fileInfo.sha256,
        retrievedAt: now,
        metadata: documentMetadata,
      },
    });
    for (const row of sourceRecordRows) row.sourceDocumentId = doc.id;

    const totalPlanned = classificationRows.length + sourceRecordRows.length + stagedRows.length;
    const existingCheckpoint = Number(batch.summary?.checkpoints?.who_atc_workbook ?? 0);
    let createdStats = { classifications: 0, sourceRecords: 0, stagedRows: 0, skipped: 0 };
    if (existingCheckpoint < totalPlanned) {
      createdStats = await prisma.$transaction(async (tx) => {
        const cls = classificationRows.length
          ? await tx.drugClassification.createMany({ data: classificationRows, skipDuplicates: true })
          : { count: 0 };
        const recs = sourceRecordRows.length
          ? await tx.clinicalSourceRecord.createMany({ data: sourceRecordRows, skipDuplicates: true })
          : { count: 0 };
        const staged = stagedRows.length
          ? await tx.clinicalImportStagedRecord.createMany({ data: stagedRows, skipDuplicates: true })
          : { count: 0 };
        const planned = classificationRows.length + sourceRecordRows.length + stagedRows.length;
        const created = cls.count + recs.count + staged.count;
        await updateBatchCheckpoint(tx, batch.id, {
          recordsRead: planned,
          recordsCreated: created,
          recordsUpdated: 0,
          recordsSkipped: planned - created,
          recordsFailed: 0,
          summary: {
            checkpoints: { who_atc_workbook: totalPlanned },
            stats: {
              classifications: cls.count,
              sourceRecords: recs.count,
              stagedRows: staged.count,
            },
          },
        });
        return { classifications: cls.count, sourceRecords: recs.count, stagedRows: staged.count, skipped: planned - created };
      }, { timeout: 120000, maxWait: 30000 });
    }

    if (invalidSheet1Codes.length || warnings.length) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugClassification',
        errorCode: 'WHO_ATC_ROW_SKIPPED',
        message: `${invalidSheet1Codes.length + warnings.length} WHO ATC workbook rows were skipped or flagged`,
        details: { invalidSheet1Codes, duplicateSheet1Codes, warnings },
      });
    }
    if (duplicateSheet1Codes.length) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugClassification',
        errorCode: 'WHO_ATC_DUPLICATE_CODE',
        message: `${duplicateSheet1Codes.length} duplicate WHO ATC sheet 1 codes were skipped`,
        details: { duplicateSheet1Codes },
      });
    }
    const errorCount = await prisma.clinicalImportError.count({ where: { batchId: batch.id, severity: 'ERROR' } });
    const actualCounts = {
      classifications: await prisma.drugClassification.count({ where: { sourceVersionId: meta.version.id, system: 'ATC' } }),
      sourceRecords: await prisma.clinicalSourceRecord.count({ where: { sourceDocumentId: doc.id, recordType: 'WHO_ATC_WORKBOOK_ROW' } }),
      stagedRows: await prisma.clinicalImportStagedRecord.count({ where: { batchId: batch.id, entityType: 'WHO_ATC_WORKBOOK_ROW' } }),
    };
    const finalSummary = {
      parsed: {
        sheets: workbook.sheetCount,
        dataRows: sourceRecordRows.length,
        sheet1NewAtcRows: classificationRows.length + invalidSheet1Codes.length + duplicateSheet1Codes.length,
        updateSheetRows: stagedRows.length,
      },
      stats: {
        ...actualCounts,
        classificationsByLevel: levels,
        sheet1InvalidCodes: invalidSheet1Codes.length,
        sheet1DuplicateCodes: duplicateSheet1Codes.length,
        skippedWarnings: warnings.length,
        createdThisRun: createdStats,
        parentLinksInferred: 0,
      },
      sheets: sheetStats,
      notes: [
        'The supplied WHO 2026 workbook is an update file, not a complete ATC hierarchy; no missing parent ATC codes were inferred.',
        'Every DrugClassification row created from sheet 1 has parentId null and level derived only from its own code format.',
        'Alterations, DDD changes, and the Norwegian working sheet remain PENDING_REVIEW source records and staging rows; they are not promoted into clinical rules.',
        'WHO ATC/DDD terms are non-commercial with commercial copying/distribution prohibited; source verification remains RESTRICTED.',
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`WHO ATC workbook import finished: ${finished.status} (${actualCounts.classifications} ATC classifications, ${actualCounts.stagedRows} staged update rows, 0 parents inferred)`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
