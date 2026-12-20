import { deterministicId, parseStrengthResult, ensureClinicalUnits } from './pipeline.mjs';
import { ensureRoutes, loadIngredientResolver, loadNameResolver, resolveNameDetailed } from './entity-resolvers.mjs';
import { emptyOpenFdaChunk } from './openfda-common.mjs';

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function buildOpenFdaContext({ units, routes, ingredients, brands, manufacturers, forms, batchId = null, sourceSystem = 'openFDA' }) {
  return { units, routes, ingredients, brands, manufacturers, forms, batchId, sourceSystem };
}

export async function createOpenFdaContext(prisma, options = {}) {
  const units = await ensureClinicalUnits(prisma);
  const routes = await ensureRoutes(prisma);
  const ingredients = await loadIngredientResolver(prisma);
  const brands = await loadNameResolver(prisma, 'drugBrand');
  const manufacturers = await loadNameResolver(prisma, 'drugManufacturer');
  const forms = await loadNameResolver(prisma, 'drugDosageForm');
  return buildOpenFdaContext({ units, routes, ingredients, brands, manufacturers, forms, ...options });
}

function recordAmbiguousMatch(ctx, chunk, now, entityType, rawName, resolved) {
  if (!ctx || !chunk || !resolved?.ambiguous) return;
  if (!Array.isArray(chunk.crosswalkCandidates)) chunk.crosswalkCandidates = [];
  chunk.crosswalkCandidates.push({
    id: deterministicId('xwalk', `${ctx.batchId ?? ctx.sourceSystem}:${entityType}:${rawName}:${resolved.candidates.map((item) => item.id).join(',')}`),
    batchId: ctx.batchId ?? null,
    entityType,
    entityId: null,
    sourceSystem: ctx.sourceSystem ?? 'openFDA',
    sourceNativeId: String(rawName),
    targetSystem: null,
    targetId: null,
    matchClassification: 'Ambiguous Match',
    confidence: null,
    reason: resolved.reason ?? 'Multiple canonical records share the normalized name',
    candidates: resolved.candidates ?? [],
    evidenceSource: resolved.evidenceSource ?? 'normalized_name',
    createdAt: now,
  });
}

export function ensureOpenFdaIngredient(ctx, chunk, now, rawName) {
  const name = normalizeText(rawName);
  if (!name) return null;
  const resolved = resolveNameDetailed(ctx.ingredients, name, 'ing');
  if (!resolved) return null;
  if (resolved.ambiguous || !resolved.id) {
    recordAmbiguousMatch(ctx, chunk, now, 'ActiveIngredient', name, resolved);
    return null;
  }
  if (resolved.created) {
    chunk.ingredients.push({
      id: resolved.id,
      canonicalName: name,
      normalizedName: resolved.normalizedName,
      ingredientType: 'ACTIVE',
      description: null,
      reviewStatus: 'IMPORTED',
      createdAt: now,
      updatedAt: now,
    });
  }
  return resolved.id;
}

export function ensureOpenFdaBrand(ctx, chunk, now, rawName) {
  const name = normalizeText(rawName);
  if (!name) return null;
  const resolved = resolveNameDetailed(ctx.brands, name, 'brand');
  if (!resolved) return null;
  if (resolved.ambiguous || !resolved.id) {
    recordAmbiguousMatch(ctx, chunk, now, 'DrugBrand', name, resolved);
    return null;
  }
  if (resolved.created) {
    chunk.brands.push({
      id: resolved.id,
      name,
      normalizedName: resolved.normalizedName,
      manufacturerId: null,
      countryCode: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return resolved.id;
}

export function ensureOpenFdaManufacturer(ctx, chunk, now, rawName) {
  const name = normalizeText(rawName);
  if (!name) return null;
  const resolved = resolveNameDetailed(ctx.manufacturers, name, 'mfr');
  if (!resolved) return null;
  if (resolved.ambiguous || !resolved.id) {
    recordAmbiguousMatch(ctx, chunk, now, 'DrugManufacturer', name, resolved);
    return null;
  }
  if (resolved.created) {
    chunk.manufacturers.push({
      id: resolved.id,
      name,
      normalizedName: resolved.normalizedName,
      countryCode: null,
      website: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return resolved.id;
}

export function ensureOpenFdaDosageForm(ctx, chunk, now, rawName) {
  const name = normalizeText(rawName);
  if (!name) return null;
  const resolved = resolveNameDetailed(ctx.forms, name, 'df');
  if (!resolved) return null;
  if (resolved.ambiguous || !resolved.id) {
    recordAmbiguousMatch(ctx, chunk, now, 'DrugDosageForm', name, resolved);
    return null;
  }
  if (resolved.created) {
    chunk.dosageForms.push({
      id: resolved.id,
      code: deterministicId('dfcode', resolved.normalizedName),
      name,
      normalizedName: resolved.normalizedName,
      createdAt: now,
    });
  }
  return resolved.id;
}

export function openFdaStrength(ctx, rawStrength, counters) {
  const raw = normalizeText(rawStrength);
  if (!raw) {
    counters.strengthMissing += 1;
    return {
      strengthValue: null,
      strengthUnitId: null,
      basisValue: null,
      basisUnitId: null,
      strengthRaw: null,
      strengthKind: 'UNKNOWN',
      strengthParseReason: 'EMPTY',
    };
  }
  const result = parseStrengthResult(raw);
  const parsed = result.ok ? result.parsed : null;
  if (!parsed || !ctx.units.has(parsed.strengthUnitCode)) {
    counters.strengthUnparsed += 1;
    return {
      strengthValue: null,
      strengthUnitId: null,
      basisValue: null,
      basisUnitId: null,
      strengthRaw: raw,
      strengthKind: parsed?.strengthKind ?? 'UNKNOWN',
      strengthParseReason: result.ok ? 'UNIT_NOT_SEEDED' : result.reason,
    };
  }
  const strengthValue = parsed.strengthValue;
  const basisValue = parsed.basisValue;
  if (!(strengthValue >= 0) || strengthValue >= 1e8 || (basisValue !== null && (!(basisValue >= 0) || basisValue >= 1e8))) {
    counters.strengthOutOfRange += 1;
    return {
      strengthValue: null,
      strengthUnitId: null,
      basisValue: null,
      basisUnitId: null,
      strengthRaw: raw,
      strengthKind: parsed.strengthKind,
      strengthParseReason: 'OUT_OF_RANGE',
    };
  }
  counters.strengthParsed += 1;
  return {
    strengthValue,
    strengthUnitId: ctx.units.get(parsed.strengthUnitCode),
    basisValue,
    basisUnitId: parsed.basisUnitCode && ctx.units.has(parsed.basisUnitCode) ? ctx.units.get(parsed.basisUnitCode) : null,
    strengthRaw: parsed.raw,
    strengthKind: parsed.strengthKind,
    strengthParseReason: null,
  };
}

export function newChunk() {
  return emptyOpenFdaChunk();
}
