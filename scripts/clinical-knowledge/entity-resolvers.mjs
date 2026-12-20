import { createHash } from 'node:crypto';
import { nameMatchKey } from './parsers.mjs';

export class NameResolver {
  constructor(rows = []) {
    this.byName = new Map();
    this.idsByName = new Map();
    this.aliasKeys = new Set();
    for (const row of rows) {
      const key = row.normalizedName;
      if (!key) continue;
      if (!this.byName.has(key)) this.byName.set(key, row.id);
      if (!this.idsByName.has(key)) this.idsByName.set(key, new Set());
      this.idsByName.get(key).add(row.id);
    }
    this.used = new Set(this.byName.keys());
  }

  registerAlias(normalizedName, id) {
    if (!normalizedName || !id) return;
    this.aliasKeys.add(normalizedName);
    if (!this.byName.has(normalizedName)) this.byName.set(normalizedName, id);
    if (!this.idsByName.has(normalizedName)) this.idsByName.set(normalizedName, new Set());
    this.idsByName.get(normalizedName).add(id);
    this.used.add(normalizedName);
  }

  registerName(normalizedName, id) {
    if (!normalizedName || !id) return;
    if (!this.byName.has(normalizedName)) this.byName.set(normalizedName, id);
    if (!this.idsByName.has(normalizedName)) this.idsByName.set(normalizedName, new Set());
    this.idsByName.get(normalizedName).add(id);
    this.used.add(normalizedName);
  }

  match(rawName) {
    const key = nameMatchKey(rawName);
    if (!key) return { key: null, status: 'Unmatched', ids: [], matchClassification: 'Unmatched', candidates: [], evidenceSource: 'name_normalization' };
    const ids = [...(this.idsByName.get(key) ?? [])];
    if (ids.length === 1) {
      const classification = this.aliasKeys.has(key) ? 'Verified Alias Match' : 'Exact Match';
      return {
        key,
        status: classification,
        ids,
        matchClassification: classification,
        candidates: [{ id: ids[0], normalizedName: key, classification }],
        evidenceSource: classification === 'Verified Alias Match' ? 'active_ingredient_synonym' : 'normalized_name',
      };
    }
    if (ids.length > 1) {
      return {
        key,
        status: 'Ambiguous Match',
        ids,
        matchClassification: 'Ambiguous Match',
        candidates: ids.map((id) => ({ id, normalizedName: key })),
        reason: `Multiple canonical records share normalized name "${key}"`,
        evidenceSource: 'normalized_name',
      };
    }
    return { key, status: 'Unmatched', ids: [], matchClassification: 'Unmatched', candidates: [], evidenceSource: 'normalized_name' };
  }

  resolve(rawName, proposedId) {
    const match = this.match(rawName);
    const key = match.key || String(proposedId);
    if (match.ids.length === 1) {
      return {
        id: match.ids[0],
        normalizedName: key,
        existing: true,
        created: false,
        ambiguous: false,
        matchClassification: match.matchClassification,
        candidates: match.candidates,
        evidenceSource: match.evidenceSource,
      };
    }
    if (match.ids.length > 1) {
      // Ambiguous names must never silently auto-link or overwrite existing rows.
      return {
        id: null,
        normalizedName: key,
        existing: true,
        created: false,
        ambiguous: true,
        matchClassification: 'Ambiguous Match',
        candidates: match.candidates,
        reason: match.reason,
        evidenceSource: match.evidenceSource,
      };
    }
    let unique = key;
    let suffix = 2;
    while (this.used.has(unique)) {
      unique = `${key}::${suffix}`;
      suffix += 1;
    }
    this.byName.set(unique, proposedId);
    if (!this.idsByName.has(unique)) this.idsByName.set(unique, new Set());
    this.idsByName.get(unique).add(proposedId);
    this.used.add(unique);
    return {
      id: proposedId,
      normalizedName: unique,
      existing: false,
      created: true,
      ambiguous: false,
      matchClassification: 'Unmatched',
      candidates: [],
      evidenceSource: 'normalized_name',
    };
  }
}

export async function loadNameResolver(prisma, model) {
  const rows = await prisma[model].findMany({ select: { id: true, normalizedName: true } });
  return new NameResolver(rows);
}

export async function loadIngredientResolver(prisma) {
  const rows = await prisma.activeIngredient.findMany({ select: { id: true, normalizedName: true } });
  const resolver = new NameResolver(rows);
  const synonyms = await prisma.activeIngredientSynonym.findMany({ select: { ingredientId: true, normalizedName: true } });
  for (const synonym of synonyms) {
    if (!synonym.normalizedName) continue;
    resolver.registerAlias(synonym.normalizedName, synonym.ingredientId);
  }
  return resolver;
}

export function resolveNameDetailed(resolver, rawName, prefix) {
  if (!rawName) return null;
  const match = resolver.match(rawName);
  if (!match.key) return null;
  if (match.ids.length === 1) {
    return {
      id: match.ids[0],
      created: false,
      normalizedName: match.key,
      matchClassification: match.matchClassification,
      candidates: match.candidates,
      evidenceSource: match.evidenceSource,
    };
  }
  if (match.ids.length > 1) {
    return {
      id: null,
      created: false,
      ambiguous: true,
      normalizedName: match.key,
      matchClassification: 'Ambiguous Match',
      candidates: match.candidates,
      reason: match.reason,
      evidenceSource: match.evidenceSource,
    };
  }
  let unique = match.key;
  let suffix = 2;
  while (resolver.used.has(unique)) {
    unique = `${match.key}::${suffix}`;
    suffix += 1;
  }
  const id = deterministicId(prefix, unique);
  resolver.registerName(unique, id);
  return {
    id,
    created: true,
    normalizedName: unique,
    matchClassification: 'Unmatched',
    candidates: [],
    evidenceSource: 'normalized_name',
  };
}

export function resolveName(resolver, rawName, prefix) {
  const resolved = resolveNameDetailed(resolver, rawName, prefix);
  if (!resolved || !resolved.id) return null;
  return { id: resolved.id, created: resolved.created, normalizedName: resolved.normalizedName };
}

const ROUTE_DEFINITIONS = [
  ['ORAL', 'Oral'],
  ['SUBLINGUAL', 'Sublingual'],
  ['BUCCAL', 'Buccal'],
  ['TOPICAL', 'Topical'],
  ['TRANSDERMAL', 'Transdermal'],
  ['INHALATION', 'Inhalation'],
  ['NASAL', 'Nasal'],
  ['OPHTHALMIC', 'Ophthalmic'],
  ['OTIC', 'Otic'],
  ['RECTAL', 'Rectal'],
  ['VAGINAL', 'Vaginal'],
  ['INTRAVENOUS', 'Intravenous'],
  ['INTRAMUSCULAR', 'Intramuscular'],
  ['SUBCUTANEOUS', 'Subcutaneous'],
  ['INTRADERMAL', 'Intradermal'],
  ['INJECTION', 'Injection'],
  ['INTRATHECAL', 'Intrathecal'],
  ['INTRA_ARTICULAR', 'Intra-articular'],
  ['INTRALESIONAL', 'Intralesional'],
  ['IRRIGATION', 'Irrigation'],
  ['IMPLANTATION', 'Implantation'],
  ['DIALYSIS', 'Dialysis'],
  ['EPIDURAL', 'Epidural'],
  ['INTRACAUDAL', 'Intracaudal'],
  ['INTRAVESICAL', 'Intravesical'],
  ['INTRAPERITONEAL', 'Intraperitoneal'],
  ['INTRACAVITARY', 'Intracavitary'],
  ['INTRA_ARTERIAL', 'Intra-arterial'],
  ['DENTAL', 'Dental'],
  ['COMPOUNDING', 'Compounding'],
];

export async function ensureRoutes(prisma) {
  const now = new Date();
  await prisma.drugRoute.createMany({
    data: ROUTE_DEFINITIONS.map(([code, name]) => ({
      id: deterministicId('route', code),
      code,
      name,
      normalizedName: nameMatchKey(name),
      createdAt: now,
    })),
    skipDuplicates: true,
  });
  const routes = await prisma.drugRoute.findMany({ select: { id: true, code: true } });
  return new Map(routes.map((route) => [route.code, route.id]));
}

export function deterministicId(prefix, value) {
  return `${prefix}_${createHash('sha1').update(String(value)).digest('hex').slice(0, 24)}`;
}

export async function ensureDosageForms(prisma, resolver, names) {
  const now = new Date();
  const rows = [];
  for (const rawName of names) {
    if (!rawName) continue;
    const key = nameMatchKey(rawName);
    const existing = resolver.match(rawName);
    if (!key || existing.ids.length) continue;
    const id = deterministicId('df', key);
    resolver.registerName(key, id);
    rows.push({
      id,
      code: `DF_${createHash('sha1').update(key).digest('hex').slice(0, 16).toUpperCase()}`,
      name: String(rawName).trim(),
      normalizedName: key,
      createdAt: now,
    });
  }
  if (rows.length) await prisma.drugDosageForm.createMany({ data: rows, skipDuplicates: true });
  return resolver;
}

export async function ensureManufacturers(prisma, resolver, names) {
  const now = new Date();
  const rows = [];
  for (const rawName of names) {
    if (!rawName) continue;
    const key = nameMatchKey(rawName);
    const existing = resolver.match(rawName);
    if (!key || existing.ids.length) continue;
    const id = deterministicId('mfr', key);
    resolver.registerName(key, id);
    rows.push({
      id,
      name: String(rawName).trim(),
      normalizedName: key,
      createdAt: now,
      updatedAt: now,
    });
  }
  if (rows.length) await prisma.drugManufacturer.createMany({ data: rows, skipDuplicates: true });
  return resolver;
}

export async function ensureBrands(prisma, resolver, names) {
  const now = new Date();
  const rows = [];
  for (const rawName of names) {
    if (!rawName) continue;
    const key = nameMatchKey(rawName);
    const existing = resolver.match(rawName);
    if (!key || existing.ids.length) continue;
    const id = deterministicId('brand', key);
    resolver.registerName(key, id);
    rows.push({
      id,
      name: String(rawName).trim(),
      normalizedName: key,
      createdAt: now,
      updatedAt: now,
    });
  }
  if (rows.length) await prisma.drugBrand.createMany({ data: rows, skipDuplicates: true });
  return resolver;
}

export async function ensureIngredients(prisma, resolver, names) {
  const now = new Date();
  const rows = [];
  for (const rawName of names) {
    if (!rawName) continue;
    const key = nameMatchKey(rawName);
    const existing = resolver.match(rawName);
    if (!key || existing.ids.length) continue;
    const id = deterministicId('ing', key);
    resolver.registerName(key, id);
    rows.push({
      id,
      canonicalName: String(rawName).trim(),
      normalizedName: key,
      ingredientType: 'ACTIVE',
      reviewStatus: 'IMPORTED',
      createdAt: now,
      updatedAt: now,
    });
  }
  if (rows.length) await prisma.activeIngredient.createMany({ data: rows, skipDuplicates: true });
  return resolver;
}
