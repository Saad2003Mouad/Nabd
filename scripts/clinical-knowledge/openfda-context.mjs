import { deterministicId, parseStrength, ensureClinicalUnits } from './pipeline.mjs';
import { ensureRoutes, loadIngredientResolver, loadNameResolver, resolveName } from './entity-resolvers.mjs';
import { emptyOpenFdaChunk } from './openfda-common.mjs';

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function buildOpenFdaContext({ units, routes, ingredients, brands, manufacturers, forms }) {
  return { units, routes, ingredients, brands, manufacturers, forms };
}

export async function createOpenFdaContext(prisma) {
  const units = await ensureClinicalUnits(prisma);
  const routes = await ensureRoutes(prisma);
  const ingredients = await loadIngredientResolver(prisma);
  const brands = await loadNameResolver(prisma, 'drugBrand');
  const manufacturers = await loadNameResolver(prisma, 'drugManufacturer');
  const forms = await loadNameResolver(prisma, 'drugDosageForm');
  return buildOpenFdaContext({ units, routes, ingredients, brands, manufacturers, forms });
}

export function ensureOpenFdaIngredient(ctx, chunk, now, rawName) {
  const name = normalizeText(rawName);
  if (!name) return null;
  const resolved = resolveName(ctx.ingredients, name, 'ing');
  if (!resolved) return null;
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
  const resolved = resolveName(ctx.brands, name, 'brand');
  if (!resolved) return null;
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
  const resolved = resolveName(ctx.manufacturers, name, 'mfr');
  if (!resolved) return null;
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
  const resolved = resolveName(ctx.forms, name, 'df');
  if (!resolved) return null;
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
    return { strengthValue: null, strengthUnitId: null, basisValue: null, basisUnitId: null };
  }
  const parsed = parseStrength(raw);
  if (!parsed || !ctx.units.has(parsed.strengthUnitCode)) {
    counters.strengthUnparsed += 1;
    return { strengthValue: null, strengthUnitId: null, basisValue: null, basisUnitId: null };
  }
  const strengthValue = parsed.strengthValue;
  const basisValue = parsed.basisValue;
  if (!(strengthValue >= 0) || strengthValue >= 1e8 || (basisValue !== null && (!(basisValue >= 0) || basisValue >= 1e8))) {
    counters.strengthOutOfRange += 1;
    return { strengthValue: null, strengthUnitId: null, basisValue: null, basisUnitId: null };
  }
  counters.strengthParsed += 1;
  return {
    strengthValue,
    strengthUnitId: ctx.units.get(parsed.strengthUnitCode),
    basisValue,
    basisUnitId: parsed.basisUnitCode && ctx.units.has(parsed.basisUnitCode) ? ctx.units.get(parsed.basisUnitCode) : null,
  };
}

export function newChunk() {
  return emptyOpenFdaChunk();
}
