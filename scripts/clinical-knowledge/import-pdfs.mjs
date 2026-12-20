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

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/g;
const RTL_MARK_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;

export function detectTextDirection(text) {
  const value = String(text ?? '');
  const arabicChars = (value.match(ARABIC_SCRIPT_RE) ?? []).length;
  const letters = (value.match(/[A-Za-z\u0600-\u06FF]/g) ?? []).length;
  const rtl = arabicChars > 0 || RTL_MARK_RE.test(value);
  const language = letters > 0 && arabicChars / letters > 0.2 ? 'ar' : null;
  return { rtl, language, arabicChars };
}

export function assessPdfPageText(text, extractionError = null) {
  const value = String(text ?? '');
  const direction = detectTextDirection(value);
  if (extractionError) {
    return { ocrNeeded: true, ocrReason: 'EXTRACTION_ERROR', rtl: direction.rtl, language: direction.language };
  }
  if (!value.trim()) {
    return { ocrNeeded: true, ocrReason: 'EMPTY_TEXT_LAYER', rtl: false, language: null };
  }
  const replacementChars = (value.match(/\ufffd/g) ?? []).length;
  const meaningful = (value.match(/[\p{L}\p{N}\s.,;:()%+\-/]/gu) ?? []).length;
  const ratio = meaningful / Math.max(1, value.length);
  if (replacementChars > 0 || ratio < 0.55) {
    return { ocrNeeded: true, ocrReason: 'GARBLED_TEXT_LAYER', rtl: direction.rtl, language: direction.language };
  }
  return { ocrNeeded: false, ocrReason: null, rtl: direction.rtl, language: direction.language };
}

const EXPLICIT_RECOMMENDATION_RE = /\b(?:should|must|recommended|recommendation|recommend|first[- ]line|contraindicated|avoid)\b|يوصى|يوصي|يجب|ينصح|ينبغي|الخط\s+الأول|الخط\s+الاول|ممنوع|لا\s+يستخدم|لا\s+تستخدم/i;
const EXPLICIT_DRUG_RE = /\b(?:medicine|medication|drug|tablet|tablets|capsule|capsules|syrup|injection|oral|intravenous|intramuscular|subcutaneous|mg|mcg|ml|units?)\b|دواء|أدوية|ادوية|علاج|حبوب|كبسول|حقن|شراب|فموي|وريدي|عضلي|تحت\s+الجلد|ملغ|مغ|وحدة/i;
const EXPLICIT_DOSE_RE = /\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|l|iu|units?)\b|\d+(?:[.,]\d+)?\s*(?:ملغ|مغ|غرام|مل|وحدة)/i;

// Extracts only explicit sentences that state a recommendation or drug/dose fact.
// Everything else remains raw PAGE_TEXT; no inferred treatment advice is created.
export function extractExplicitPdfFacts(text, pageNumber, { maxFacts = 25 } = {}) {
  const blocks = String(text ?? '').split(/\n+/).map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const facts = [];
  const seen = new Set();
  for (let blockIndex = 0; blockIndex < blocks.length; blockIndex += 1) {
    const block = blocks[blockIndex];
    if (block.length < 25) continue;
    const sentences = block.split(/(?<=[.!?؟])\s+/).map((part) => part.trim()).filter((part) => part.length >= 20);
    const candidates = sentences.length ? sentences : [block];
    for (let sentenceIndex = 0; sentenceIndex < candidates.length; sentenceIndex += 1) {
      const sentence = candidates[sentenceIndex].slice(0, 1800);
      if (seen.has(sentence)) continue;
      const isRecommendation = EXPLICIT_RECOMMENDATION_RE.test(sentence);
      const isDrugFact = EXPLICIT_DOSE_RE.test(sentence) || (EXPLICIT_DRUG_RE.test(sentence) && /\b(?:dose|dosing|administer|given|take|avoid|contraindicated)\b|جرعة|يعطى|تعطى|تناول|تجنب/i.test(sentence));
      const isGuidelineStatement = isRecommendation && (EXPLICIT_DRUG_RE.test(sentence) || /\b(?:treatment|therapy|patient|patients|diagnosis|management)\b|علاج|المريض|المرضى|التشخيص|التدبير/i.test(sentence));
      if (!isDrugFact && !isGuidelineStatement && !isRecommendation) continue;
      // Ignore page-running headers, tables of contents, and pure references.
      if (/^(?:page\s+\d+|table of contents|المحتويات)/i.test(sentence) || /^\[\d+\]/.test(sentence)) continue;
      seen.add(sentence);
      const fact = {
        factCode: `PDF-P${pageNumber}-B${blockIndex + 1}-S${sentenceIndex + 1}-${sha256(sentence).slice(0, 8)}`,
        kind: isRecommendation ? 'RECOMMENDATION' : 'EXPLICIT_FACT',
        text: sentence,
        pageNumber,
        paragraphIndex: blockIndex + 1,
        sentenceIndex: sentenceIndex + 1,
        sourceLocator: `p.${pageNumber}:b.${blockIndex + 1}:s.${sentenceIndex + 1}`,
        explicit: true,
        recommendation: isRecommendation,
      };
      facts.push(fact);
      if (facts.length >= maxFacts) return facts;
    }
  }
  return facts;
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
        const quality = assessPdfPageText(text, null);
        pages.push({
          pageNumber,
          text,
          nonEmpty: text.length > 0,
          characterCount: text.length,
          extractionError: null,
          ocrNeeded: quality.ocrNeeded,
          ocrReason: quality.ocrReason,
          rtl: quality.rtl,
        });
        page.cleanup?.();
      } catch (error) {
        pages.push({
          pageNumber,
          text: '',
          nonEmpty: false,
          characterCount: 0,
          extractionError: error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500),
          ocrNeeded: true,
          ocrReason: 'EXTRACTION_ERROR',
          rtl: false,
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
    const pageQuality = new Map(extraction.pages.map((page) => [page.pageNumber, assessPdfPageText(page.text, page.extractionError)]));
    const ocrPages = extraction.pages.filter((page) => pageQuality.get(page.pageNumber)?.ocrNeeded);
    const ocrReasonCounts = {};
    for (const page of ocrPages) {
      const reason = pageQuality.get(page.pageNumber)?.ocrReason ?? 'UNKNOWN';
      ocrReasonCounts[reason] = (ocrReasonCounts[reason] ?? 0) + 1;
    }
    const pageFacts = new Map(extraction.pages.map((page) => [
      page.pageNumber,
      page.nonEmpty ? extractExplicitPdfFacts(page.text, page.pageNumber) : [],
    ]));
    const allFacts = [...pageFacts.values()].flat();
    const explicitRecommendations = allFacts.filter((fact) => fact.kind === 'RECOMMENDATION');
    const rtlPages = extraction.pages.filter((page) => pageQuality.get(page.pageNumber)?.rtl).length;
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
      ocrNeededPages: ocrPages.length,
      ocrNeededExamples: ocrPages.slice(0, 50).map((page) => ({
        pageNumber: page.pageNumber,
        reason: pageQuality.get(page.pageNumber)?.ocrReason,
      })),
      ocrReasonCounts,
      rtlPages,
      explicitFactsExtracted: allFacts.length,
      explicitRecommendationsDetected: explicitRecommendations.length,
      extractor: PDF_EXTRACTOR,
      textLayerQuality: 'Raw text is extracted from the embedded PDF text layer without OCR. Pages flagged ocrNeeded have empty, garbled, or failed text extraction and require OCR/human review; raw extracted text is preserved as-is and Arabic RTL ordering may be imperfect.',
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
    const recommendationRows = [];
    const seenRecommendationCodes = new Set();
    if (pagesToWrite.length) {
      logger(`PDF ${sourceKey}: ${extraction.pages.length} pages, ${nonEmptyPages} with text, ${emptyPages.length} empty, ${ocrPages.length} OCR-needed, ${rtlPages} RTL, ${extractionErrors.length} extraction errors${startPage ? ` (resuming after page ${startPage})` : ''}`);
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
        const quality = pageQuality.get(page.pageNumber) ?? assessPdfPageText(page.text, page.extractionError);
        const facts = pageFacts.get(page.pageNumber) ?? [];
        const pageLanguage = quality.language ?? pdfDefinition.language;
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
            ocrNeeded: quality.ocrNeeded,
            ocrReason: quality.ocrReason,
            rtl: quality.rtl,
            language: pageLanguage,
            paragraphCount: page.text ? page.text.split(/\n+/).filter(Boolean).length : 0,
            extractedFacts: facts.map((fact) => ({
              factCode: fact.factCode,
              kind: fact.kind,
              text: fact.text,
              pageNumber: fact.pageNumber,
              paragraphIndex: fact.paragraphIndex,
              sourceLocator: fact.sourceLocator,
              explicit: fact.explicit,
            })),
            sourceVersion: sourceDefinition.version,
            guidelineCode: pdfDefinition.guidelineCode ?? null,
          },
          processingStatus: quality.ocrNeeded ? 'OCR_NEEDED' : (page.nonEmpty ? 'TEXT_EXTRACTED' : 'EMPTY_PAGE'),
          ocrNeeded: quality.ocrNeeded,
          extractionReason: quality.ocrReason,
          priority: quality.ocrNeeded ? 10 : (facts.some((fact) => fact.kind === 'RECOMMENDATION') ? 20 : 100),
          processedAt: now,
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
            language: pageLanguage,
            pageNumber: page.pageNumber,
            paragraphIndex: null,
            sourceLocator,
            sectionOrder: page.pageNumber,
            checksum: contentChecksum,
            rtl: quality.rtl,
            isRawFallback: false,
            extractionReason: quality.ocrNeeded ? `RAW_TEXT_PRESERVED_OCR_NEEDED:${quality.ocrReason}` : null,
            createdAt: now,
          });
        }
        if (guidelineVersion) {
          for (const fact of facts) {
            if (fact.kind !== 'RECOMMENDATION') continue;
            const code = `PDF-${fact.factCode}`;
            if (seenRecommendationCodes.has(code)) continue;
            seenRecommendationCodes.add(code);
            recommendationRows.push({
              id: deterministicId('grec', `${guidelineVersion.id}:${code}`),
              guidelineVersionId: guidelineVersion.id,
              code,
              text: fact.text,
              strength: 'NOT_RATED',
              evidenceGrade: null,
              population: null,
              exceptions: null,
              sourceRecordId: recordId,
              sourceLocator: fact.sourceLocator,
              sourcePageNumber: page.pageNumber,
              extractionMethod: 'EXPLICIT_SENTENCE_RULE_V1',
              reviewStatus: 'PENDING_REVIEW',
              displayOrder: page.pageNumber * 1000 + fact.paragraphIndex * 10 + (fact.sentenceIndex ?? 0),
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }
      const lastPage = slice[slice.length - 1].pageNumber;
      const result = await prisma.$transaction(async (tx) => {
        const recordIds = recordRows.map((row) => row.id);
        const sectionIds = sectionRows.map((row) => row.id);
        const existingRecords = recordIds.length
          ? await tx.clinicalSourceRecord.findMany({
            where: { id: { in: recordIds } },
            select: { id: true },
          })
          : [];
        const existingSections = sectionIds.length
          ? await tx.clinicalSourceDocumentSection.findMany({
            where: { id: { in: sectionIds } },
            select: { id: true },
          })
          : [];
        const existingRecordIds = new Set(existingRecords.map((row) => row.id));
        const existingSectionIds = new Set(existingSections.map((row) => row.id));
        const newRecordRows = recordRows.filter((row) => !existingRecordIds.has(row.id));
        const newSectionRows = sectionRows.filter((row) => !existingSectionIds.has(row.id));
        const records = newRecordRows.length
          ? await tx.clinicalSourceRecord.createMany({ data: newRecordRows, skipDuplicates: true })
          : { count: 0 };
        const sections = newSectionRows.length
          ? await tx.clinicalSourceDocumentSection.createMany({ data: newSectionRows, skipDuplicates: true })
          : { count: 0 };
        let recordsUpdated = 0;
        let sectionsUpdated = 0;
        if (existingRecordIds.size) {
          const updatePayload = recordRows
            .filter((row) => existingRecordIds.has(row.id))
            .map((row) => ({
              id: row.id,
              sourceLocator: row.sourceLocator ?? null,
              sourceUrl: row.sourceUrl ?? null,
              recordChecksum: row.recordChecksum ?? null,
              metadata: row.metadata ?? null,
              processingStatus: row.processingStatus ?? null,
              ocrNeeded: row.ocrNeeded === true,
              extractionReason: row.extractionReason ?? null,
              priority: row.priority ?? 100,
              processedAt: row.processedAt instanceof Date ? row.processedAt.toISOString() : row.processedAt ?? null,
              updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : row.updatedAt ?? null,
            }));
          recordsUpdated += Number(await tx.$executeRawUnsafe(
            `UPDATE "ClinicalSourceRecord" AS r
             SET "sourceLocator" = v."sourceLocator",
                 "sourceUrl" = v."sourceUrl",
                 "recordChecksum" = v."recordChecksum",
                 metadata = v.metadata,
                 "processingStatus" = v."processingStatus",
                 "ocrNeeded" = v."ocrNeeded",
                 "extractionReason" = v."extractionReason",
                 priority = v.priority,
                 "processedAt" = v."processedAt" AT TIME ZONE 'UTC',
                 "updatedAt" = v."updatedAt" AT TIME ZONE 'UTC'
             FROM jsonb_to_recordset($1::jsonb) AS v(
               id text,
               "sourceLocator" text,
               "sourceUrl" text,
               "recordChecksum" text,
               metadata jsonb,
               "processingStatus" text,
               "ocrNeeded" boolean,
               "extractionReason" text,
               priority integer,
               "processedAt" timestamptz,
               "updatedAt" timestamptz
             )
             WHERE r.id = v.id`,
            JSON.stringify(updatePayload),
          ));
        }
        if (existingSectionIds.size) {
          const updatePayload = sectionRows
            .filter((row) => existingSectionIds.has(row.id))
            .map((row) => ({
              id: row.id,
              sectionTitle: row.sectionTitle ?? null,
              content: row.content,
              language: row.language ?? null,
              pageNumber: row.pageNumber ?? null,
              paragraphIndex: row.paragraphIndex ?? null,
              sourceLocator: row.sourceLocator ?? null,
              sectionOrder: row.sectionOrder ?? 0,
              checksum: row.checksum ?? null,
              rtl: row.rtl === true,
              isRawFallback: row.isRawFallback === true,
              extractionReason: row.extractionReason ?? null,
            }));
          sectionsUpdated = Number(await tx.$executeRawUnsafe(
            `UPDATE "ClinicalSourceDocumentSection" AS s
             SET "sectionTitle" = v."sectionTitle",
                 content = v.content,
                 language = v.language,
                 "pageNumber" = v."pageNumber",
                 "paragraphIndex" = v."paragraphIndex",
                 "sourceLocator" = v."sourceLocator",
                 "sectionOrder" = v."sectionOrder",
                 checksum = v.checksum,
                 rtl = v.rtl,
                 "isRawFallback" = v."isRawFallback",
                 "extractionReason" = v."extractionReason"
             FROM jsonb_to_recordset($1::jsonb) AS v(
               id text,
               "sectionTitle" text,
               content text,
               language text,
               "pageNumber" integer,
               "paragraphIndex" integer,
               "sourceLocator" text,
               "sectionOrder" integer,
               checksum text,
               rtl boolean,
               "isRawFallback" boolean,
               "extractionReason" text
             )
             WHERE s.id = v.id`,
            JSON.stringify(updatePayload),
          ));
        }
        const recordsUpdatedTotal = recordsUpdated + sectionsUpdated;
        await updateBatchCheckpoint(tx, batch.id, {
          recordsRead: recordRows.length,
          recordsCreated: records.count + sections.count,
          recordsUpdated: recordsUpdatedTotal,
          recordsSkipped: 0,
          recordsFailed: 0,
          summary: {
            checkpoints: { pdf_pages: lastPage },
            stats: {
              sourceRecords: newRecordRows.length,
              pageTextSections: newSectionRows.length,
              sourceRecordsUpdated: recordsUpdated,
              sectionsUpdated,
            },
          },
        });
        return {
          records: records.count,
          sections: sections.count,
          recordsUpdated,
          sectionsUpdated,
          updated: recordsUpdatedTotal,
        };
      }, { timeout: 180000, maxWait: 30000 });
      pagesWrittenThisRun += recordRows.length;
      sectionsWrittenThisRun += result.sections + result.sectionsUpdated;
      process.stdout.write(`\r  PDF ${sourceKey}: stored pages through ${lastPage}/${extraction.numPages}   `);
    }
    if (pagesToWrite.length) process.stdout.write('\n');

    let recommendationsWritten = 0;
    if (recommendationRows.length) {
      const result = await prisma.guidelineRecommendation.createMany({
        data: recommendationRows,
        skipDuplicates: true,
      });
      recommendationsWritten = result.count;
    }

    if (ocrPages.length) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'PDF_PAGE',
        errorCode: 'PDF_OCR_NEEDED',
        message: `${ocrPages.length} pages in ${baseName} need OCR or manual review; raw text was not replaced`,
        details: {
          count: ocrPages.length,
          reasons: ocrReasonCounts,
          examples: ocrPages.slice(0, 20).map((page) => ({
            pageNumber: page.pageNumber,
            reason: pageQuality.get(page.pageNumber)?.ocrReason,
          })),
        },
      });
    }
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
        ocrNeededPages: ocrPages.length,
        ocrReasonCounts,
        rtlPages,
        explicitFactsExtracted: allFacts.length,
        explicitRecommendationsDetected: explicitRecommendations.length,
      },
      stats: {
        ...actualCounts,
        pagesWrittenThisRun,
        sectionsWrittenThisRun,
        guidelineVersionId: guidelineVersion?.id ?? null,
        recommendationsWritten,
        ocrNeededPages: ocrPages.length,
        explicitFactsExtracted: allFacts.length,
      },
      pdfInfo: extraction.info,
      documentMetadata,
      notes: [
        `Raw text was extracted per page from the PDF text layer using ${PDF_EXTRACTOR.name}@${PDF_EXTRACTOR.version} without OCR; empty, garbled, or failed pages are flagged ocrNeeded and recorded honestly without replacing raw text.`,
        'Extracted pages and any explicit guideline recommendations remain PENDING_REVIEW; Arabic RTL ordering and ligatures may be imperfect and require human review.',
        'Only explicit recommendation/drug sentences with page, paragraph, and source-record provenance were structured; no inferred clinical advice was created.',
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
