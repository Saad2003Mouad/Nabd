import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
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
import {
  PDF_DEFINITIONS,
  SOURCE_DEFINITIONS,
  discoverSourceFiles,
} from './source-definitions.mjs';

const require = createRequire(import.meta.url);
const pdfjsDir = path.dirname(require.resolve('pdfjs-dist/package.json'));
const standardFontDataUrl = `${pathToFileURL(path.join(pdfjsDir, 'standard_fonts')).href}/`;

export const PDF_EXTRACTOR = {
  name: 'pdfjs-dist',
  version: '4.10.38',
  method: 'PDF text layer extraction (no OCR)',
};

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function normalizePdfPageText(items) {
  const pieces = [];
  for (const item of items ?? []) {
    if (!item || typeof item.str !== 'string') continue;
    pieces.push(item.str);
    pieces.push(item.hasEOL ? '\n' : ' ');
  }
  return pieces
    .join('')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sanitizePdfInfo(info) {
  const output = {};
  if (!info || typeof info !== 'object') return output;
  for (const key of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate', 'PDFFormatVersion']) {
    const value = info[key];
    if (value === undefined || value === null) continue;
    output[key] = String(value).replace(/\u0000/g, '').slice(0, 500);
  }
  return output;
}

export async function extractPdfPages(filePath) {
  const data = new Uint8Array(await readFile(filePath));
  const loadingTask = getDocument({
    data,
    disableFontFace: true,
    useSystemFonts: false,
    standardFontDataUrl,
    isEvalSupported: false,
  });
  let pdf;
  try {
    pdf = await loadingTask.promise;
    let info = {};
    try {
      const metadata = await pdf.getMetadata();
      info = sanitizePdfInfo(metadata?.info);
    } catch {
      info = {};
    }
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      try {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const text = normalizePdfPageText(content.items);
        pages.push({
          pageNumber,
          text,
          nonEmpty: text.length > 0,
          characterCount: text.length,
          extractionError: null,
        });
        page.cleanup?.();
      } catch (error) {
        pages.push({
          pageNumber,
          text: '',
          nonEmpty: false,
          characterCount: 0,
          extractionError: error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500),
        });
      }
    }
    return { numPages: pdf.numPages, info, pages };
  } finally {
    if (pdf) await pdf.destroy();
    else if (loadingTask?.destroy) await loadingTask.destroy();
  }
}

function resolvePdfDefinition(sourceKey) {
  const pdfDefinition = PDF_DEFINITIONS.find((item) => item.sourceKey === sourceKey);
  if (!pdfDefinition) throw new Error(`Unknown PDF source key: ${sourceKey}`);
  const sourceDefinition = SOURCE_DEFINITIONS[sourceKey];
  if (!sourceDefinition) throw new Error(`Missing source definition for PDF source key: ${sourceKey}`);
  return { pdfDefinition, sourceDefinition };
}

export async function importPdfSource(prisma, sourceKey, { resume = false, retry = false, logger = console.log } = {}) {
  const { pdfDefinition, sourceDefinition } = resolvePdfDefinition(sourceKey);
  const files = await discoverSourceFiles();
  const filePath = files[pdfDefinition.fileKey];
  if (!filePath) throw new Error(`Source file not discovered for PDF source ${sourceKey} (${pdfDefinition.fileKey})`);
  const fileInfo = await fileHashes(filePath);
  const baseName = path.basename(filePath);
  const meta = await ensureSourceMetadata(prisma, sourceDefinition, fileInfo.sha256);
  const licenseReview = meta.license.useType === 'UNKNOWN'
    ? 'NEEDS_REVIEW'
    : (meta.license.useType === 'NON_COMMERCIAL' ? 'RESTRICTED' : meta.license.redistribution);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: sourceDefinition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: fileInfo.sha256,
    options: {
      source: sourceKey,
      pdfFile: baseName,
      extractor: PDF_EXTRACTOR,
      licenseReview,
    },
    resume,
    retry,
  });
  if (completed) {
    logger(`PDF source ${sourceKey} batch already completed (${batch.id}); no duplicate extraction performed.`);
    return { batch, skipped: true };
  }

  const now = new Date();
  try {
    logger(`PDF ${sourceKey}: extracting text layer with ${PDF_EXTRACTOR.name}@${PDF_EXTRACTOR.version}`);
    const extraction = await extractPdfPages(filePath);
    const emptyPages = extraction.pages.filter((page) => !page.nonEmpty);
    const extractionErrors = extraction.pages.filter((page) => page.extractionError);
    const extractedCharacters = extraction.pages.reduce((sum, page) => sum + page.characterCount, 0);
    const nonEmptyPages = extraction.pages.length - emptyPages.length;
    const documentMetadata = {
      fileName: baseName,
      sizeBytes: fileInfo.sizeBytes,
      sha256: fileInfo.sha256,
      md5: fileInfo.md5,
      pages: extraction.numPages,
      nonEmptyPages,
      emptyPages: emptyPages.length,
      emptyPageNumbers: emptyPages.map((page) => page.pageNumber),
      extractedCharacters,
      extractionErrors: extractionErrors.length,
      extractor: PDF_EXTRACTOR,
      textLayerQuality: 'Text extracted from the embedded PDF text layer without OCR; Arabic ligatures and RTL visual ordering may be imperfect and require human review.',
      pdfInfo: extraction.info,
      language: pdfDefinition.language,
      countryCode: pdfDefinition.countryCode,
      sourceVerificationStatus: meta.source.verificationStatus,
      licenseReview,
      reuseRights: meta.license.useType === 'UNKNOWN' ? 'NEEDS_REVIEW' : meta.license.useType,
      guidelineCode: pdfDefinition.guidelineCode ?? null,
    };
    const doc = await prisma.clinicalSourceDocument.upsert({
      where: { sourceId_externalId: { sourceId: meta.source.id, externalId: baseName } },
      update: {
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        checksum: fileInfo.sha256,
        title: pdfDefinition.title,
        documentType: pdfDefinition.documentType,
        language: pdfDefinition.language,
        countryCode: pdfDefinition.countryCode,
        metadata: documentMetadata,
      },
      create: {
        id: deterministicId('cdoc', `${meta.source.id}:${baseName}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: baseName,
        title: pdfDefinition.title,
        documentType: pdfDefinition.documentType,
        sourceUrl: sourceDefinition.sourceUrl ?? null,
        language: pdfDefinition.language,
        countryCode: pdfDefinition.countryCode,
        checksum: fileInfo.sha256,
        retrievedAt: now,
        metadata: documentMetadata,
      },
    });

    let guidelineVersion = null;
    if (pdfDefinition.guidelineCode) {
      const guideline = await prisma.clinicalGuideline.upsert({
        where: { code: pdfDefinition.guidelineCode },
        update: {
          title: pdfDefinition.guidelineTitle,
          countryCode: pdfDefinition.countryCode ?? null,
        },
        create: {
          id: deterministicId('guide', pdfDefinition.guidelineCode),
          code: pdfDefinition.guidelineCode,
          title: pdfDefinition.guidelineTitle,
          topicCode: null,
          topicSystem: null,
          countryCode: pdfDefinition.countryCode ?? null,
          createdAt: now,
          updatedAt: now,
        },
      });
      guidelineVersion = await prisma.clinicalGuidelineVersion.upsert({
        where: {
          guidelineId_version: {
            guidelineId: guideline.id,
            version: sourceDefinition.version,
          },
        },
        update: {
          sourceVersionId: meta.version.id,
          checksum: fileInfo.sha256,
          reviewStatus: 'PENDING_REVIEW',
        },
        create: {
          id: deterministicId('gver', `${guideline.id}:${sourceDefinition.version}`),
          guidelineId: guideline.id,
          sourceVersionId: meta.version.id,
          version: sourceDefinition.version,
          publishedAt: null,
          effectiveAt: null,
          expiresAt: null,
          reviewStatus: 'PENDING_REVIEW',
          reviewedAt: null,
          sourceUrl: null,
          checksum: fileInfo.sha256,
          createdAt: now,
          updatedAt: now,
        },
      });
    }

    const startPage = Number(batch.summary?.checkpoints?.pdf_pages ?? 0);
    let pagesWrittenThisRun = 0;
    let sectionsWrittenThisRun = 0;
    const chunkSize = 100;
    const pagesToWrite = extraction.pages.filter((page) => page.pageNumber > startPage);
    if (pagesToWrite.length) {
      logger(`PDF ${sourceKey}: ${extraction.pages.length} pages, ${nonEmptyPages} with text, ${emptyPages.length} empty, ${extractionErrors.length} extraction errors${startPage ? ` (resuming after page ${startPage})` : ''}`);
    }
    for (let offset = 0; offset < pagesToWrite.length; offset += chunkSize) {
      const slice = pagesToWrite.slice(offset, offset + chunkSize);
      const recordRows = [];
      const sectionRows = [];
      for (const page of slice) {
        const externalId = `page:${page.pageNumber}`;
        const sourceLocator = `p.${page.pageNumber}`;
        const recordId = deterministicId('csrec', `${doc.id}:${externalId}`);
        const contentChecksum = page.nonEmpty ? sha256(page.text) : null;
        recordRows.push({
          id: recordId,
          sourceDocumentId: doc.id,
          externalId,
          recordType: 'PDF_PAGE',
          sourceLocator,
          sourceUrl: sourceDefinition.sourceUrl ?? null,
          recordChecksum: contentChecksum,
          metadata: {
            pageNumber: page.pageNumber,
            nonEmpty: page.nonEmpty,
            characterCount: page.characterCount,
            extractionError: page.extractionError,
          },
          reviewStatus: 'PENDING_REVIEW',
          importedAt: now,
          createdAt: now,
          updatedAt: now,
        });
        if (page.nonEmpty) {
          sectionRows.push({
            id: deterministicId('cssec', `${recordId}:PAGE_TEXT:${sourceLocator}`),
            sourceRecordId: recordId,
            sectionCode: 'PAGE_TEXT',
            sectionTitle: `Page ${page.pageNumber}`,
            content: page.text,
            language: pdfDefinition.language,
            pageNumber: page.pageNumber,
            sourceLocator,
            sectionOrder: page.pageNumber,
            checksum: contentChecksum,
            createdAt: now,
          });
        }
      }
      const lastPage = slice[slice.length - 1].pageNumber;
      const result = await prisma.$transaction(async (tx) => {
        const records = await tx.clinicalSourceRecord.createMany({ data: recordRows, skipDuplicates: true });
        const sections = sectionRows.length
          ? await tx.clinicalSourceDocumentSection.createMany({ data: sectionRows, skipDuplicates: true })
          : { count: 0 };
        const planned = recordRows.length + sectionRows.length;
        await updateBatchCheckpoint(tx, batch.id, {
          recordsRead: recordRows.length,
          recordsCreated: records.count + sections.count,
          recordsUpdated: 0,
          recordsSkipped: planned - records.count - sections.count,
          recordsFailed: 0,
          summary: {
            checkpoints: { pdf_pages: lastPage },
            stats: {
              sourceRecords: records.count,
              pageTextSections: sections.count,
            },
          },
        });
        return { records: records.count, sections: sections.count };
      }, { timeout: 180000, maxWait: 30000 });
      pagesWrittenThisRun += recordRows.length;
      sectionsWrittenThisRun += result.sections;
      process.stdout.write(`\r  PDF ${sourceKey}: stored pages through ${lastPage}/${extraction.numPages}   `);
    }
    if (pagesToWrite.length) process.stdout.write('\n');

    if (extractionErrors.length) {
      await recordImportError(prisma, batch.id, {
        severity: 'ERROR',
        entityType: 'PDF_PAGE',
        errorCode: 'PDF_PAGE_EXTRACTION_FAILED',
        message: `${extractionErrors.length} pages failed text extraction in ${baseName}`,
        details: {
          count: extractionErrors.length,
          examples: extractionErrors.slice(0, 20).map((page) => ({ pageNumber: page.pageNumber, error: page.extractionError })),
        },
      });
    }
    if (licenseReview === 'NEEDS_REVIEW') {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'MedicalSource',
        errorCode: 'PDF_REUSE_LICENSE_NEEDS_REVIEW',
        message: `Reuse licence for ${sourceDefinition.name} is not stated in the supplied file; source remains NEEDS_REVIEW`,
        details: { sourceKey, licenseIdentifier: meta.license.identifier },
      });
    }
    const errorCount = await prisma.clinicalImportError.count({ where: { batchId: batch.id, severity: 'ERROR' } });
    const actualCounts = {
      sourceRecords: await prisma.clinicalSourceRecord.count({ where: { sourceDocumentId: doc.id, recordType: 'PDF_PAGE' } }),
      pageTextSections: await prisma.clinicalSourceDocumentSection.count({
        where: { sourceRecord: { sourceDocumentId: doc.id }, sectionCode: 'PAGE_TEXT' },
      }),
    };
    const finalSummary = {
      parsed: {
        fileName: baseName,
        pages: extraction.numPages,
        nonEmptyPages,
        emptyPages: emptyPages.length,
        extractedCharacters,
        extractionErrors: extractionErrors.length,
      },
      stats: {
        ...actualCounts,
        pagesWrittenThisRun,
        sectionsWrittenThisRun,
        guidelineVersionId: guidelineVersion?.id ?? null,
      },
      pdfInfo: extraction.info,
      documentMetadata,
      notes: [
        `Text was extracted per page from the PDF text layer using ${PDF_EXTRACTOR.name}@${PDF_EXTRACTOR.version} without OCR; empty or image-only pages are recorded honestly as records without section text.`,
        'Extracted pages remain PENDING_REVIEW; Arabic RTL ordering and ligatures may be imperfect and require human review.',
        ...(licenseReview === 'NEEDS_REVIEW'
          ? ['No explicit reuse licence was found in the supplied document; reuse rights are flagged NEEDS_REVIEW and the text is kept internal for review only.']
          : ['WHO ATC/DDD publication terms are non-commercial and prohibit commercial copying/distribution; the extracted text remains restricted and unapproved.']),
      ],
    };
    const finished = await finishBatch(prisma, batch, {
      status: errorCount > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      summaryPatch: finalSummary,
    });
    logger(`PDF ${sourceKey} import finished: ${finished.status} (${actualCounts.sourceRecords} page records, ${actualCounts.pageTextSections} page text sections)`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
