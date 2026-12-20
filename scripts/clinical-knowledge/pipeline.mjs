import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { nameMatchKey } from './parsers.mjs';

export const IMPORTER_VERSION = 'nabd-clinical-importer-1.1.0';

const hashCache = new Map();

export async function fileHashes(file) {
  if (hashCache.has(file)) return hashCache.get(file);
  const promise = (async () => {
    const sha256 = createHash('sha256');
    const md5 = createHash('md5');
    let sizeBytes = 0;
    for await (const chunk of createReadStream(file)) {
      sha256.update(chunk);
      md5.update(chunk);
      sizeBytes += chunk.length;
    }
    return { sha256: sha256.digest('hex'), md5: md5.digest('hex'), sizeBytes };
  })();
  hashCache.set(file, promise);
  return promise;
}

export async function combinedInputChecksum(files) {
  const infos = [];
  for (const file of files) {
    const info = await fileHashes(file);
    infos.push({ file, ...info });
  }
  const digest = createHash('sha256');
  for (const info of infos.sort((a, b) => a.file.localeCompare(b.file))) {
    digest.update(info.file);
    digest.update(info.sha256);
  }
  return { checksum: digest.digest('hex'), files: infos };
}

export function deterministicId(prefix, value) {
  return `${prefix}_${createHash('sha1').update(String(value)).digest('hex').slice(0, 24)}`;
}

export function chunkArray(values, size) {
  const output = [];
  for (let index = 0; index < values.length; index += size) output.push(values.slice(index, index + size));
  return output;
}

export function asDateOrNull(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function languageCode(value) {
  const code = String(value ?? '').trim().toLowerCase();
  if (!code) return null;
  if (code === 'eng') return 'en';
  if (code === 'ara') return 'ar';
  if (code === 'lat') return 'la';
  return code.length > 3 ? code.slice(0, 3) : code;
}

const REVIEW_STATUSES = new Set(['IMPORTED', 'PENDING_REVIEW']);

export function assertImportReviewStatus(value) {
  if (!REVIEW_STATUSES.has(value)) {
    throw new Error(`Importer may only write IMPORTED or PENDING_REVIEW, received ${value}`);
  }
  return value;
}

const UNIT_DEFINITIONS = [
  ['MG', 'milligram', 'mg', 'MASS'],
  ['G', 'gram', 'g', 'MASS'],
  ['KG', 'kilogram', 'kg', 'MASS'],
  ['MCG', 'microgram', 'mcg', 'MASS'],
  ['ML', 'millilitre', 'ml', 'VOLUME'],
  ['L', 'litre', 'l', 'VOLUME'],
  ['MEQ', 'milliequivalent', 'meq', 'EQUIVALENT'],
  ['UNIT', 'unit', 'unit', 'ACTIVITY'],
  ['IU', 'international unit', 'iu', 'ACTIVITY'],
  ['PCT', 'percent', '%', 'RATIO'],
  ['ACTUAT', 'actuation', 'actuat', 'COUNT'],
  ['DOSE', 'dose', 'dose', 'COUNT'],
  ['HR', 'hour', 'hr', 'TIME'],
  ['DAY', 'day', 'day', 'TIME'],
  ['MG_ML', 'milligram per millilitre', 'mg/ml', 'CONCENTRATION'],
  ['MG_MG', 'milligram per milligram', 'mg/mg', 'RATIO'],
  ['MCG_ML', 'microgram per millilitre', 'mcg/ml', 'CONCENTRATION'],
  ['G_ML', 'gram per millilitre', 'g/ml', 'CONCENTRATION'],
  ['MG_G', 'milligram per gram', 'mg/g', 'RATIO'],
];

const UNIT_ALIASES = new Map([
  ['mg', 'MG'], ['milligram', 'MG'], ['milligrams', 'MG'],
  ['g', 'G'], ['gram', 'G'], ['grams', 'G'], ['gm', 'G'],
  ['kg', 'KG'], ['kilogram', 'KG'], ['kilograms', 'KG'],
  ['mcg', 'MCG'], ['ug', 'MCG'], ['µg', 'MCG'], ['microgram', 'MCG'], ['micrograms', 'MCG'],
  ['ml', 'ML'], ['milliliter', 'ML'], ['millilitre', 'ML'], ['milliliters', 'ML'], ['millilitres', 'ML'],
  ['l', 'L'], ['liter', 'L'], ['litre', 'L'], ['liters', 'L'], ['litres', 'L'],
  ['meq', 'MEQ'], ['milliequivalent', 'MEQ'], ['milliequivalents', 'MEQ'],
  ['unit', 'UNIT'], ['units', 'UNIT'], ['u', 'UNIT'], ['unt', 'UNIT'], ['unts', 'UNIT'],
  ['iu', 'IU'], ['internationalunit', 'IU'],
  ['%', 'PCT'], ['pct', 'PCT'], ['percent', 'PCT'],
  ['actuat', 'ACTUAT'], ['actuation', 'ACTUAT'], ['actuations', 'ACTUAT'],
  ['dose', 'DOSE'], ['doses', 'DOSE'],
  ['hr', 'HR'], ['hour', 'HR'], ['hours', 'HR'],
  ['day', 'DAY'], ['days', 'DAY'],
]);

export async function ensureClinicalUnits(prisma) {
  const now = new Date();
  await prisma.clinicalUnit.createMany({
    data: UNIT_DEFINITIONS.map(([code, displayName, normalizedName, dimension]) => ({
      id: deterministicId('unit', code),
      code,
      displayName,
      normalizedName,
      system: 'NABD_IMPORT',
      dimension,
      isActive: true,
      createdAt: now,
    })),
    skipDuplicates: true,
  });
  const units = await prisma.clinicalUnit.findMany({ select: { id: true, code: true } });
  return new Map(units.map((unit) => [unit.code, unit.id]));
}

export function parseNumericToken(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  let normalized;
  if (lastComma >= 0 && lastDot >= 0) {
    // Whichever separator appears last is the decimal separator.
    if (lastComma > lastDot) {
      normalized = text.replaceAll('.', '').replace(',', '.');
    } else {
      normalized = text.replaceAll(',', '');
    }
  } else if (lastComma >= 0) {
    const commaCount = (text.match(/,/g) ?? []).length;
    const digitsAfter = text.length - lastComma - 1;
    if (commaCount > 1) {
      normalized = text.replaceAll(',', '');
    } else if (digitsAfter === 3 && /^[1-9]\d{0,2},[0-9]{3}$/.test(text)) {
      // 1,000 is a thousands separator; 1,5 / 0,5 / 12,50 are decimal commas.
      normalized = text.replace(',', '');
    } else if (digitsAfter >= 1 && digitsAfter <= 2 && /^\d+,\d{1,2}$/.test(text)) {
      normalized = text.replace(',', '.');
    } else {
      return null;
    }
  } else if (lastDot >= 0) {
    const dotCount = (text.match(/\./g) ?? []).length;
    normalized = dotCount > 1 ? text.replaceAll('.', '') : text;
  } else {
    normalized = text;
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

export function classifyStrength(text, parsed) {
  const lower = String(text ?? '').toLowerCase();
  if (/total|package|bottle|vial|container|carton/.test(lower) && !/per\s+(?:dose|actuation|unit|ml|l)\b/.test(lower)) {
    return 'TOTAL_PRODUCT_QUANTITY';
  }
  if (/\bper\s+dose\b|\beach\s+(?:dose|actuation|unit)\b|\/\s*dose\b|\/\s*actuation\b/.test(lower)) return 'DOSE';
  if (parsed?.basisUnitCode) return 'CONCENTRATION';
  return parsed?.strengthValue !== null && parsed?.strengthValue !== undefined ? 'STRENGTH' : 'UNKNOWN';
}

export function parseStrengthResult(raw) {
  const rawText = String(raw ?? '');
  const text = rawText
    .normalize('NFKC')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/µ/g, 'u')
    .trim();
  if (!text) return { ok: false, raw: rawText, reason: 'EMPTY' };
  const match = text.match(/^([0-9][0-9,.]*)\s*([A-Za-z%]+)(?:\s*\/\s*([0-9][0-9,.]*)?\s*([A-Za-z%]+)?)?(?:\s+(.*))?$/);
  if (!match) return { ok: false, raw: rawText, reason: 'UNRECOGNIZED_FORMAT' };
  const strengthValue = parseNumericToken(match[1]);
  if (strengthValue === null) return { ok: false, raw: rawText, reason: 'INVALID_NUMBER' };
  const unitKey = String(match[2] ?? '').toLowerCase();
  const strengthUnitCode = UNIT_ALIASES.get(unitKey);
  if (!strengthUnitCode) return { ok: false, raw: rawText, reason: 'UNKNOWN_UNIT' };
  let basisValue = null;
  let basisUnitCode = null;
  if (match[3] || match[4]) {
    const denominator = parseNumericToken(match[3]);
    const denominatorUnit = match[4] ? UNIT_ALIASES.get(String(match[4]).toLowerCase()) : null;
    if (match[3] && denominator === null) return { ok: false, raw: rawText, reason: 'INVALID_BASIS_NUMBER' };
    if (match[4] && !denominatorUnit) return { ok: false, raw: rawText, reason: 'UNKNOWN_BASIS_UNIT' };
    if (denominator !== null && denominator !== 1) basisValue = denominator;
    if (denominatorUnit) {
      basisUnitCode = denominatorUnit;
      if (basisValue === null) basisValue = 1;
    }
  }
  const suffix = String(match[5] ?? '').trim();
  const parsed = {
    raw: rawText.trim(),
    normalizedText: text,
    strengthValue,
    strengthUnitCode,
    basisValue,
    basisUnitCode,
    strengthKind: 'UNKNOWN',
    suffix: suffix || null,
  };
  parsed.strengthKind = classifyStrength(text, parsed);
  return { ok: true, raw: rawText, parsed };
}

export function parseStrength(raw) {
  const result = parseStrengthResult(raw);
  return result.ok ? result.parsed : null;
}

const ROUTE_ALIASES = new Map([
  ['ORAL', 'ORAL'], ['ORALLY', 'ORAL'], ['PO', 'ORAL'], ['BY MOUTH', 'ORAL'], ['ORAL-21', 'ORAL'], ['ORAL-28', 'ORAL'],
  ['SUBLINGUAL', 'SUBLINGUAL'], ['BUCCAL', 'BUCCAL'],
  ['TOPICAL', 'TOPICAL'], ['CUTANEOUS', 'TOPICAL'],
  ['TRANSDERMAL', 'TRANSDERMAL'],
  ['INHALATION', 'INHALATION'], ['INHALED', 'INHALATION'], ['RESPIRATORY (INHALATION)', 'INHALATION'],
  ['NASAL', 'NASAL'],
  ['OPHTHALMIC', 'OPHTHALMIC'], ['OCULAR', 'OPHTHALMIC'],
  ['OTIC', 'OTIC'],
  ['RECTAL', 'RECTAL'],
  ['VAGINAL', 'VAGINAL'],
  ['INTRAVENOUS', 'INTRAVENOUS'], ['IV', 'INTRAVENOUS'], ['IV (INFUSION)', 'INTRAVENOUS'],
  ['INTRAMUSCULAR', 'INTRAMUSCULAR'], ['IM', 'INTRAMUSCULAR'],
  ['SUBCUTANEOUS', 'SUBCUTANEOUS'], ['SC', 'SUBCUTANEOUS'],
  ['INTRADERMAL', 'INTRADERMAL'],
  ['INJECTION', 'INJECTION'], ['INJECTABLE', 'INJECTION'], ['PARENTERAL', 'INJECTION'],
  ['INTRATHECAL', 'INTRATHECAL'],
  ['INTRA-ARTICULAR', 'INTRA_ARTICULAR'], ['INTRAARTICULAR', 'INTRA_ARTICULAR'],
  ['INTRALESIONAL', 'INTRALESIONAL'],
  ['IRRIGATION', 'IRRIGATION'],
  ['IMPLANTATION', 'IMPLANTATION'], ['IMPLANT', 'IMPLANTATION'],
  ['DIALYSIS', 'DIALYSIS'],
  ['EPIDURAL', 'EPIDURAL'],
  ['INTRACAUDAL', 'INTRACAUDAL'],
  ['INTRAVESICAL', 'INTRAVESICAL'],
  ['INTRAPERITONEAL', 'INTRAPERITONEAL'],
  ['INTRACAVITARY', 'INTRACAVITARY'],
  ['INTRA-ARTERIAL', 'INTRA_ARTERIAL'],
  ['DENTAL', 'DENTAL'],
  ['FOR RX COMPOUNDING', 'COMPOUNDING'],
]);

const ROUTE_LABELS = new Map([
  ['ORAL', 'Oral'], ['SUBLINGUAL', 'Sublingual'], ['BUCCAL', 'Buccal'], ['TOPICAL', 'Topical'],
  ['TRANSDERMAL', 'Transdermal'], ['INHALATION', 'Inhalation'], ['NASAL', 'Nasal'],
  ['OPHTHALMIC', 'Ophthalmic'], ['OTIC', 'Otic'], ['RECTAL', 'Rectal'], ['VAGINAL', 'Vaginal'],
  ['INTRAVENOUS', 'Intravenous'], ['INTRAMUSCULAR', 'Intramuscular'], ['SUBCUTANEOUS', 'Subcutaneous'],
  ['INTRADERMAL', 'Intradermal'], ['INJECTION', 'Injection'], ['INTRATHECAL', 'Intrathecal'],
  ['INTRA_ARTICULAR', 'Intra-articular'], ['INTRALESIONAL', 'Intralesional'], ['IRRIGATION', 'Irrigation'],
  ['IMPLANTATION', 'Implantation'], ['DIALYSIS', 'Dialysis'], ['EPIDURAL', 'Epidural'],
  ['INTRACAUDAL', 'Intracaudal'], ['INTRAVESICAL', 'Intravesical'], ['INTRAPERITONEAL', 'Intraperitoneal'],
  ['INTRACAVITARY', 'Intracavitary'], ['INTRA_ARTERIAL', 'Intra-arterial'], ['DENTAL', 'Dental'],
  ['COMPOUNDING', 'Compounding'],
]);

function matchRoutePiece(piece) {
  if (ROUTE_ALIASES.has(piece)) return ROUTE_ALIASES.get(piece);
  for (const [alias, code] of ROUTE_ALIASES) {
    if (piece.includes(alias)) return code;
  }
  return null;
}

export function normalizeRoute(raw) {
  const text = String(raw ?? '').trim().toUpperCase();
  if (!text) return null;
  const pieces = text.split(/[|,/;]+/).map((part) => part.trim()).filter(Boolean);
  for (const piece of pieces) {
    const code = matchRoutePiece(piece);
    if (code) return code;
  }
  for (const [alias, code] of ROUTE_ALIASES) {
    if (text.includes(alias)) return code;
  }
  return null;
}

// Returns every explicitly stated route in source order without inventing
// routes for unknown values. Existing normalizeRoute() keeps its first-match
// contract for backward compatibility.
export function normalizeRoutes(raw) {
  const inputs = Array.isArray(raw) ? raw : [raw];
  const routes = [];
  const seen = new Set();
  for (const input of inputs) {
    const text = String(input ?? '').trim().toUpperCase();
    if (!text) continue;
    const pieces = text.split(/[|,/;]+/).map((part) => part.trim()).filter(Boolean);
    for (const piece of pieces) {
      const code = matchRoutePiece(piece);
      if (!code || seen.has(code)) continue;
      seen.add(code);
      routes.push({ code, raw: piece });
    }
  }
  return routes;
}

export function routeDisplayName(code) {
  return ROUTE_LABELS.get(code) ?? code.replaceAll('_', ' ').toLowerCase();
}

export async function ensureSourceMetadata(prisma, definition, inputChecksum) {
  const now = new Date();
  const source = await prisma.medicalSource.upsert({
    where: { key: definition.key },
    update: {
      name: definition.name,
      publisher: definition.publisher ?? null,
      kind: definition.kind,
      description: definition.description ?? null,
      homepageUrl: definition.homepageUrl ?? null,
      countryCode: definition.countryCode ?? null,
      verificationStatus: definition.verificationStatus ?? 'UNVERIFIED',
    },
    create: {
      id: deterministicId('src', definition.key),
      key: definition.key,
      name: definition.name,
      publisher: definition.publisher ?? null,
      kind: definition.kind,
      description: definition.description ?? null,
      homepageUrl: definition.homepageUrl ?? null,
      countryCode: definition.countryCode ?? null,
      verificationStatus: definition.verificationStatus ?? 'UNVERIFIED',
      createdAt: now,
      updatedAt: now,
    },
  });

  const licenseDefinition = definition.license;
  const license = await prisma.medicalSourceLicense.upsert({
    where: { sourceId_identifier: { sourceId: source.id, identifier: licenseDefinition.identifier } },
    update: {
      name: licenseDefinition.name,
      termsUrl: licenseDefinition.termsUrl ?? null,
      useType: licenseDefinition.useType,
      commercialUse: licenseDefinition.commercialUse,
      redistribution: licenseDefinition.redistribution,
      attributionRequired: licenseDefinition.attributionRequired ?? null,
      shareAlike: licenseDefinition.shareAlike ?? null,
      notes: licenseDefinition.notes ?? null,
    },
    create: {
      id: deterministicId('lic', `${definition.key}:${licenseDefinition.identifier}`),
      sourceId: source.id,
      identifier: licenseDefinition.identifier,
      name: licenseDefinition.name,
      termsUrl: licenseDefinition.termsUrl ?? null,
      useType: licenseDefinition.useType,
      commercialUse: licenseDefinition.commercialUse,
      redistribution: licenseDefinition.redistribution,
      attributionRequired: licenseDefinition.attributionRequired ?? null,
      shareAlike: licenseDefinition.shareAlike ?? null,
      notes: licenseDefinition.notes ?? null,
      createdAt: now,
      updatedAt: now,
    },
  });

  const version = await prisma.medicalSourceVersion.upsert({
    where: { sourceId_version: { sourceId: source.id, version: definition.version } },
    update: {
      licenseId: license.id,
      releaseDate: definition.releaseDate ?? null,
      sourceUrl: definition.sourceUrl ?? null,
      checksum: inputChecksum,
      notes: `Latest import prepared by ${IMPORTER_VERSION}; clinical content remains unapproved and batch status is tracked separately.`,
    },
    create: {
      id: deterministicId('ver', `${definition.key}:${definition.version}`),
      sourceId: source.id,
      licenseId: license.id,
      version: definition.version,
      releaseDate: definition.releaseDate ?? null,
      publishedAt: null,
      sourceUrl: definition.sourceUrl ?? null,
      checksum: inputChecksum,
      status: 'IMPORTED',
      notes: `Imported by ${IMPORTER_VERSION}; clinical content remains unapproved.`,
      createdAt: now,
      updatedAt: now,
    },
  });

  return { source, license, version };
}

function mergeSummary(base, patch) {
  const next = { ...(base && typeof base === 'object' ? base : {}) };
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value && typeof value === 'object' && !Array.isArray(value) && next[key] && typeof next[key] === 'object' && !Array.isArray(next[key])) {
      next[key] = { ...next[key], ...value };
    } else {
      next[key] = value;
    }
  }
  return next;
}

function versionStatusForBatch(status) {
  return status === 'COMPLETED' || status === 'COMPLETED_WITH_ERRORS' ? 'IMPORTED' : 'AVAILABLE';
}

async function syncVersionImportState(prisma, sourceVersionId, data) {
  if (!sourceVersionId) return;
  try {
    await prisma.medicalSourceVersion.update({
      where: { id: sourceVersionId },
      data,
    });
  } catch {
    // Version mirroring is best-effort for mocked test clients without the model.
  }
}

export async function getOrCreateBatch(prisma, { sourceKey, sourceVersionId, inputChecksum, options = {}, resume = false, retry = false }) {
  const idempotencyKey = `${sourceKey}:${inputChecksum}:${IMPORTER_VERSION}`;
  const existing = await prisma.clinicalImportBatch.findUnique({ where: { idempotencyKey } });
  if (existing) {
    if (existing.status === 'COMPLETED' && !retry) {
      return { batch: existing, existing: true, completed: true };
    }
    if (!resume && !retry) {
      const hint = existing.status === 'COMPLETED_WITH_ERRORS'
        ? 'completed with errors; fix the recorded errors and re-run with --retry to reprocess (or --resume to continue from checkpoints)'
        : `incomplete import batch already exists (${existing.id}, status ${existing.status}); re-run with --resume or --retry`;
      throw new Error(`An ${hint}.`);
    }
    const attempt = new Date().toISOString();
    let summary = mergeSummary(existing.summary, {
      ...(resume && !retry ? { resumedAt: attempt } : { retriedAt: attempt }),
      options,
      retryCount: Number(existing.summary?.retryCount ?? 0) + (retry ? 1 : 0),
    });
    if (summary.failure) {
      summary = mergeSummary(summary, {
        failureHistory: [...(Array.isArray(summary.failureHistory) ? summary.failureHistory : []), summary.failure],
        failure: null,
      });
    }
    if (retry) {
      // Retry after fixes must reprocess from the beginning; resume preserves checkpoints.
      summary.checkpoints = {};
      summary.donePartitions = {};
      summary.partitions = {};
    }
    const batch = await prisma.clinicalImportBatch.update({
      where: { id: existing.id },
      data: {
        status: 'RUNNING',
        startedAt: existing.startedAt ?? new Date(),
        completedAt: null,
        summary,
        ...(retry
          ? { recordsRead: 0, recordsCreated: 0, recordsUpdated: 0, recordsSkipped: 0, recordsFailed: 0 }
          : {}),
      },
    });
    await syncVersionImportState(prisma, existing.sourceVersionId, {
      lastImportBatchId: existing.id,
      lastImportStatus: 'RUNNING',
      lastImportFinishedAt: null,
    });
    return { batch, existing: true, completed: false };
  }

  const summary = {
    sourceKey,
    importerVersion: IMPORTER_VERSION,
    options,
    checkpoints: {},
    parsed: {},
    stats: {},
    notes: [],
    retryCount: 0,
    startedAt: new Date().toISOString(),
  };
  const batchId = deterministicId('batch', idempotencyKey);
  const batch = await prisma.clinicalImportBatch.create({
    data: {
      id: batchId,
      sourceVersionId,
      idempotencyKey,
      importerVersion: IMPORTER_VERSION,
      inputChecksum,
      status: 'RUNNING',
      startedAt: new Date(),
      summary,
    },
  });
  await syncVersionImportState(prisma, sourceVersionId, {
    lastImportBatchId: batchId,
    lastImportStatus: 'RUNNING',
    lastImportFinishedAt: null,
  });
  return { batch, existing: false, completed: false };
}

export async function updateBatchCheckpoint(tx, batchId, patch) {
  const current = await tx.clinicalImportBatch.findUnique({ where: { id: batchId }, select: { summary: true } });
  const summary = mergeSummary(current?.summary, patch.summary);
  return tx.clinicalImportBatch.update({
    where: { id: batchId },
    data: {
      recordsRead: patch.recordsRead ? { increment: patch.recordsRead } : undefined,
      recordsCreated: patch.recordsCreated ? { increment: patch.recordsCreated } : undefined,
      recordsUpdated: patch.recordsUpdated ? { increment: patch.recordsUpdated } : undefined,
      recordsSkipped: patch.recordsSkipped ? { increment: patch.recordsSkipped } : undefined,
      recordsFailed: patch.recordsFailed ? { increment: patch.recordsFailed } : undefined,
      summary,
    },
  });
}

export async function writeChunksWithCheckpoint(prisma, batch, stage, rows, { chunkSize = 1000, writeChunk, label = stage } = {}) {
  const start = Number(batch.summary?.checkpoints?.[stage] ?? 0);
  let processed = 0;
  for (let offset = start; offset < rows.length; offset += chunkSize) {
    const slice = rows.slice(offset, offset + chunkSize);
    const result = await prisma.$transaction(async (tx) => {
      const counts = await writeChunk(tx, slice, offset);
      await updateBatchCheckpoint(tx, batch.id, {
        recordsRead: counts.recordsRead ?? slice.length,
        recordsCreated: counts.recordsCreated ?? 0,
        recordsUpdated: counts.recordsUpdated ?? 0,
        recordsSkipped: counts.recordsSkipped ?? 0,
        recordsFailed: counts.recordsFailed ?? 0,
        summary: {
          checkpoints: { [stage]: Math.min(rows.length, offset + slice.length) },
          stats: counts.stats ?? {},
        },
      });
      return counts;
    }, { timeout: 180000, maxWait: 30000 });
    processed += slice.length;
    if (typeof label === 'string') process.stdout.write(`\r  ${label}: ${Math.min(rows.length, offset + slice.length).toLocaleString('en-US')}/${rows.length.toLocaleString('en-US')}   `);
  }
  if (processed && typeof label === 'string') process.stdout.write('\n');
  return { processed, total: rows.length, start };
}

export async function streamRecordsWithCheckpoint(prisma, batch, stage, iterate, transform, writeChunk, { chunkSize = 1000, label = stage } = {}) {
  const start = Number(batch.summary?.checkpoints?.[stage] ?? 0);
  let index = 0;
  let lastFlushed = start;
  let buffer = [];
  const flush = async () => {
    if (!buffer.length) return;
    const slice = buffer;
    buffer = [];
    const endIndex = index;
    const result = await prisma.$transaction(async (tx) => {
      const counts = await writeChunk(tx, slice, lastFlushed);
      await updateBatchCheckpoint(tx, batch.id, {
        recordsRead: counts.recordsRead ?? slice.length,
        recordsCreated: counts.recordsCreated ?? 0,
        recordsUpdated: counts.recordsUpdated ?? 0,
        recordsSkipped: counts.recordsSkipped ?? 0,
        recordsFailed: counts.recordsFailed ?? 0,
        summary: {
          checkpoints: { [stage]: endIndex },
          stats: counts.stats ?? {},
        },
      });
      return counts;
    }, { timeout: 180000, maxWait: 30000 });
    lastFlushed = endIndex;
    if (typeof label === 'string') process.stdout.write(`\r  ${label}: ${endIndex.toLocaleString('en-US')} records   `);
    return result;
  };

  await iterate(async (record, recordIndex) => {
    index = recordIndex;
    if (recordIndex <= start) return;
    const transformed = await transform(record, recordIndex);
    if (transformed) buffer.push(transformed);
    if (buffer.length >= chunkSize) await flush();
  });
  await flush();
  if (typeof label === 'string') process.stdout.write('\n');
  return { processed: index - start, lastIndex: index };
}

export async function recordImportError(tx, batchId, { severity = 'ERROR', entityType = null, externalRecordId = null, errorCode, message, details = null, attempts = 1 }) {
  const id = deterministicId('err', `${batchId}:${errorCode}:${entityType ?? ''}:${externalRecordId ?? ''}:${message}`);
  const safeMessage = String(message).slice(0, 4000);
  return tx.clinicalImportError.upsert({
    where: { id },
    update: {
      severity,
      message: safeMessage,
      details,
      attempts: { increment: 1 },
    },
    create: {
      id,
      batchId,
      severity,
      entityType,
      externalRecordId,
      errorCode,
      message: safeMessage,
      details,
      attempts,
    },
  });
}

export async function finishBatch(prisma, batch, { status = 'COMPLETED', summaryPatch = {}, recordsFailed = 0 } = {}) {
  const current = await prisma.clinicalImportBatch.findUnique({
    where: { id: batch.id },
    select: { summary: true, sourceVersionId: true },
  });
  const finishedAt = new Date();
  const summary = mergeSummary(current?.summary, {
    ...summaryPatch,
    finishedAt: finishedAt.toISOString(),
    latestStatus: status,
  });
  const updated = await prisma.clinicalImportBatch.update({
    where: { id: batch.id },
    data: {
      status,
      completedAt: finishedAt,
      recordsFailed: recordsFailed ? { increment: recordsFailed } : undefined,
      summary,
    },
  });
  await syncVersionImportState(prisma, current?.sourceVersionId ?? batch.sourceVersionId, {
    lastImportBatchId: batch.id,
    lastImportStatus: status,
    lastImportFinishedAt: finishedAt,
    status: versionStatusForBatch(status),
  });
  return updated;
}

export async function failBatch(prisma, batch, error) {
  const current = await prisma.clinicalImportBatch.findUnique({
    where: { id: batch.id },
    select: { summary: true, sourceVersionId: true },
  });
  const failedAt = new Date();
  const summary = mergeSummary(current?.summary, {
    failure: {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack?.slice(0, 4000) : null,
      failedAt: failedAt.toISOString(),
    },
    latestStatus: 'FAILED',
  });
  const updated = await prisma.clinicalImportBatch.update({
    where: { id: batch.id },
    data: { status: 'FAILED', completedAt: failedAt, summary },
  });
  await syncVersionImportState(prisma, current?.sourceVersionId ?? batch.sourceVersionId, {
    lastImportBatchId: batch.id,
    lastImportStatus: 'FAILED',
    lastImportFinishedAt: failedAt,
    status: versionStatusForBatch('FAILED'),
  });
  return updated;
}

export async function fileStatSafe(file) {
  try {
    return await stat(file);
  } catch {
    return null;
  }
}
