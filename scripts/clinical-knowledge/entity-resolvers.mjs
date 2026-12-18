import { createHash } from 'node:crypto';
import { nameMatchKey } from './parsers.mjs';

export class NameResolver {
  constructor(rows = []) {
    this.byName = new Map(rows.map((row) => [row.normalizedName, row.id]));
    this.used = new Set(this.byName.keys());
  }

  resolve(rawName, proposedId) {
    const key = nameMatchKey(rawName) || String(proposedId);
    if (this.byName.has(key)) return { id: this.byName.get(key), normalizedName: key, existing: true, created: false };
    let unique = key;
    let suffix = 2;
    while (this.used.has(unique)) {
      unique = `${key}::${suffix}`;
      suffix += 1;
    }
    this.byName.set(unique, proposedId);
    this.used.add(unique);
    return { id: proposedId, normalizedName: unique, existing: false, created: true };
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
    resolver.used.add(synonym.normalizedName);
    if (!resolver.byName.has(synonym.normalizedName)) resolver.byName.set(synonym.normalizedName, synonym.ingredientId);
  }
  return resolver;
}

export function resolveName(resolver, rawName, prefix) {
  if (!rawName) return null;
  const key = nameMatchKey(rawName);
  if (!key) return null;
  if (resolver.byName.has(key)) return { id: resolver.byName.get(key), created: false, normalizedName: key };
  let unique = key;
  let suffix = 2;
  while (resolver.used.has(unique)) {
    unique = `${key}::${suffix}`;
    suffix += 1;
  }
  const id = deterministicId(prefix, unique);
  resolver.byName.set(unique, id);
  resolver.used.add(unique);
  return { id, created: true, normalizedName: unique };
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
    if (!key || resolver.byName.has(key)) continue;
    const id = deterministicId('df', key);
    resolver.byName.set(key, id);
    resolver.used.add(key);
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
    if (!key || resolver.byName.has(key)) continue;
    const id = deterministicId('mfr', key);
    resolver.byName.set(key, id);
    resolver.used.add(key);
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
    if (!key || resolver.byName.has(key)) continue;
    const id = deterministicId('brand', key);
    resolver.byName.set(key, id);
    resolver.used.add(key);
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
    if (!key || resolver.byName.has(key)) continue;
    const id = deterministicId('ing', key);
    resolver.byName.set(key, id);
    resolver.used.add(key);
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
