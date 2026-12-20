import path from 'node:path';
import { listZipEntries, openZipEntry } from './archive.mjs';
import { nameMatchKey, parseRrf } from './parsers.mjs';
import {
  assertImportReviewStatus,
  asDateOrNull,
  chunkArray,
  combinedInputChecksum,
  deterministicId,
  ensureClinicalUnits,
  ensureSourceMetadata,
  failBatch,
  fileHashes,
  finishBatch,
  getOrCreateBatch,
  languageCode,
  parseStrengthResult,
  recordImportError,
  writeChunksWithCheckpoint,
} from './pipeline.mjs';
import { NameResolver, ensureRoutes, loadNameResolver } from './entity-resolvers.mjs';
import { discoverSourceFiles, SOURCE_DEFINITIONS } from './source-definitions.mjs';

const PRODUCT_TYPES = new Set(['SCD', 'SCDG', 'SBD', 'SBDG']);
const BRANDED_PRODUCT_TYPES = new Set(['SBD', 'SBDG']);
const CONSTITUENT_TYPES = new Set(['SCDC', 'SBDC']);
const CANONICAL_TTY_PRIORITY = new Map([
  ['IN', 0],
  ['SCD', 0],
  ['SCDG', 0],
  ['SBD', 0],
  ['SBDG', 0],
  ['BN', 0],
  ['DF', 0],
  ['SCDC', 0],
  ['SBDC', 0],
  ['MIN', 1],
  ['PIN', 1],
  ['SY', 3],
  ['PSN', 4],
  ['TMSY', 9],
]);
const INGREDIENT_RELATIONS = new Set([
  'ingredient_of',
  'has_ingredient',
  'active_ingredient_of',
  'has_active_ingredient',
]);

function addMapSet(map, key, value) {
  if (!key || !value) return;
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(value);
}

function addMapArray(map, key, value) {
  if (!key || !value) return;
  let list = map.get(key);
  if (!list) {
    list = [];
    map.set(key, list);
  }
  if (!list.includes(value)) list.push(value);
}

export function parseConstituentStrengthFallback(constituentName) {
  const match = String(constituentName ?? '').match(
    /(?:^|\s)([0-9][0-9.,]*\s*(?:MG|G|MCG|ML|L|MEQ|UNITS?|IU|%)(?:\s*\/\s*[0-9.]*\s*(?:ML|MG|G|L|ACTUAT|HR|1))?)\s*$/i,
  );
  return match ? match[1].trim() : null;
}

export async function parseRxNormArchive(zipPath, { logger = () => {} } = {}) {
  const entries = await listZipEntries(zipPath);
  const requiredNames = ['RXNCONSO.RRF', 'RXNREL.RRF', 'RXNSAT.RRF'];
  const selected = new Map();
  for (const suffix of requiredNames) {
    const matching = entries.filter((entry) => entry.name.endsWith(suffix));
    if (matching.length !== 1) throw new Error(`RxNorm archive must contain exactly one ${suffix}`);
    selected.set(suffix, matching[0]);
  }

  const conso = new Map();
  const termsByCui = new Map();
  let consoLines = 0;
  logger('RxNorm: parsing RXNCONSO.RRF');
  const consoEntry = await openZipEntry(zipPath, selected.get('RXNCONSO.RRF'));
  const consoResult = await parseRrf(consoEntry.stream, (fields) => {
    if (fields[11] !== 'RXNORM') return;
    const cui = fields[0];
    const tty = fields[12];
    const term = fields[14] ?? '';
    if (!cui || !tty || !term) return;
    const current = conso.get(cui);
    const priority = CANONICAL_TTY_PRIORITY.get(tty) ?? 5;
    const currentPriority = current ? (CANONICAL_TTY_PRIORITY.get(current.tty) ?? 5) : Number.POSITIVE_INFINITY;
    if (!current || priority < currentPriority) {
      conso.set(cui, { cui, tty, name: term, language: languageCode(fields[1]) });
    }
    termsByCui.set(cui, [...(termsByCui.get(cui) ?? []), { term, tty, language: languageCode(fields[1]) }]);
  });
  await consoEntry.complete;
  consoLines = consoResult.lines;

  const ingredientCuis = new Set();
  const productCuis = new Set();
  const brandProductCuis = new Set();
  const brandCuis = new Set();
  const dfCuis = new Set();
  const constituentCuis = new Set();
  for (const [cui, info] of conso) {
    if (info.tty === 'IN') ingredientCuis.add(cui);
    else if (PRODUCT_TYPES.has(info.tty)) {
      productCuis.add(cui);
      if (BRANDED_PRODUCT_TYPES.has(info.tty)) brandProductCuis.add(cui);
    } else if (info.tty === 'BN') brandCuis.add(cui);
    else if (info.tty === 'DF') dfCuis.add(cui);
    else if (CONSTITUENT_TYPES.has(info.tty)) constituentCuis.add(cui);
  }

  const productDoseForm = new Map();
  const productBrand = new Map();
  const rxnAiRows = new Map();
  const directProductIngredients = new Map();
  const brandIngredients = new Map();
  const constituentIngredients = new Map();
  const constituentAlias = new Map();
  const constituentToBrand = new Map();
  const pinToIngredient = new Map();
  const productConstituents = new Map();
  const productTradenameFallback = new Map();

  logger('RxNorm: parsing RXNREL.RRF');
  const relEntry = await openZipEntry(zipPath, selected.get('RXNREL.RRF'));
  let relLines = 0;
  const relResult = await parseRrf(relEntry.stream, (fields) => {
    if (fields[10] !== 'RXNORM') return;
    const a = fields[0];
    const b = fields[4];
    const rela = fields[7];
    if (!a || !b || !rela) return;
    if (rela === 'dose_form_of' && productCuis.has(a) && dfCuis.has(b)) {
      productDoseForm.set(a, b);
      return;
    }
    if ((rela === 'has_tradename' || rela === 'tradename_of') && productCuis.has(a) && productCuis.has(b)) {
      const brandedA = BRANDED_PRODUCT_TYPES.has(conso.get(a)?.tty);
      const brandedB = BRANDED_PRODUCT_TYPES.has(conso.get(b)?.tty);
      if (brandedA && !brandedB) addMapSet(productTradenameFallback, a, b);
      else if (brandedB && !brandedA) addMapSet(productTradenameFallback, b, a);
      return;
    }
    if ((rela === 'ingredient_of' || rela === 'has_ingredient') && brandProductCuis.has(a) && brandCuis.has(b)) {
      productBrand.set(a, b);
      return;
    }
    if (rela === 'ingredient_of' && brandProductCuis.has(a) && brandCuis.has(b)) return;
    if (rela === 'has_ingredient' && brandCuis.has(a) && brandProductCuis.has(b)) {
      productBrand.set(b, a);
      return;
    }
    if (rela === 'constitutes' && productCuis.has(a)) {
      addMapSet(productConstituents, a, b);
      if (CONSTITUENT_TYPES.has(b) || conso.get(b)) constituentCuis.add(b);
      return;
    }
    if (rela === 'constitutes' && CONSTITUENT_TYPES.has(a) && productCuis.has(b)) {
      addMapSet(productConstituents, b, a);
      return;
    }
    if ((INGREDIENT_RELATIONS.has(rela)) && productCuis.has(a) && ingredientCuis.has(b)) {
      addMapSet(directProductIngredients, a, b);
      return;
    }
    if ((INGREDIENT_RELATIONS.has(rela)) && ingredientCuis.has(a) && productCuis.has(b)) {
      addMapSet(directProductIngredients, b, a);
      return;
    }
    if (INGREDIENT_RELATIONS.has(rela) && constituentCuis.has(a) && ingredientCuis.has(b)) {
      addMapSet(constituentIngredients, a, b);
      return;
    }
    if (INGREDIENT_RELATIONS.has(rela) && ingredientCuis.has(a) && constituentCuis.has(b)) {
      addMapSet(constituentIngredients, b, a);
      return;
    }
    if (INGREDIENT_RELATIONS.has(rela) && CONSTITUENT_TYPES.has(a) && brandCuis.has(b)) {
      addMapSet(constituentToBrand, a, b);
      return;
    }
    if (INGREDIENT_RELATIONS.has(rela) && brandCuis.has(a) && CONSTITUENT_TYPES.has(b)) {
      addMapSet(constituentToBrand, b, a);
      return;
    }
    if (rela === 'has_tradename' && CONSTITUENT_TYPES.has(a) && CONSTITUENT_TYPES.has(b)) {
      constituentAlias.set(a, b);
      return;
    }
    if (rela === 'has_tradename' && brandCuis.has(a) && ingredientCuis.has(b)) {
      addMapSet(brandIngredients, a, b);
      return;
    }
    if (rela === 'tradename_of' && ingredientCuis.has(a) && brandCuis.has(b)) {
      addMapSet(brandIngredients, b, a);
      return;
    }
    if (rela === 'has_form' && conso.get(a)?.tty === 'PIN' && ingredientCuis.has(b)) {
      pinToIngredient.set(a, b);
      return;
    }
    if (rela === 'form_of' && ingredientCuis.has(a) && conso.get(b)?.tty === 'PIN') {
      pinToIngredient.set(b, a);
      return;
    }
    if ((rela === 'precise_ingredient_of' || rela === 'has_precise_ingredient') && conso.get(a)?.tty === 'PIN' && ingredientCuis.has(b)) {
      pinToIngredient.set(a, b);
      return;
    }
    if ((rela === 'precise_ingredient_of' || rela === 'has_precise_ingredient') && ingredientCuis.has(a) && conso.get(b)?.tty === 'PIN') {
      pinToIngredient.set(b, a);
    }
  });
  await relEntry.complete;
  relLines = relResult.lines;

  const constituentStrengths = new Map();
  logger('RxNorm: parsing RXNSAT.RRF');
  const satEntry = await openZipEntry(zipPath, selected.get('RXNSAT.RRF'));
  const satResult = await parseRrf(satEntry.stream, (fields) => {
    if (fields[9] !== 'RXNORM') return;
    const cui = fields[0];
    const atn = fields[8];
    const value = fields[10] ?? '';
    if (!cui || !atn) return;
    if (atn === 'RXN_STRENGTH' && (constituentCuis.has(cui) || conso.get(cui)?.tty === 'SCDC' || conso.get(cui)?.tty === 'SBDC')) {
      constituentStrengths.set(cui, value);
    } else if (atn === 'RXN_AI' && productCuis.has(cui)) {
      const match = value.match(/^\{(\d+)\}\s+(\d+)$/);
      if (match) {
        const list = rxnAiRows.get(cui) ?? [];
        list.push({ constituentCui: match[1], ingredientCui: match[2] });
        rxnAiRows.set(cui, list);
      }
    }
  });
  await satEntry.complete;
  const satLines = satResult.lines;

  function resolveConstituentIngredient(constituentCui, seen = new Set()) {
    if (seen.has(constituentCui)) return [];
    seen.add(constituentCui);
    const direct = [...(constituentIngredients.get(constituentCui) ?? [])].filter((cui) => ingredientCuis.has(cui));
    if (direct.length) return [...new Set(direct)];
    const alias = constituentAlias.get(constituentCui);
    if (alias) {
      const aliased = resolveConstituentIngredient(alias, seen);
      if (aliased.length) return aliased;
    }
    const throughBrand = [...(constituentToBrand.get(constituentCui) ?? [])];
    const viaBrand = [];
    for (const bnCui of throughBrand) {
      for (const ingCui of brandIngredients.get(bnCui) ?? []) if (ingredientCuis.has(ingCui)) viaBrand.push(ingCui);
    }
    if (viaBrand.length) return [...new Set(viaBrand)];
    return [];
  }

  const productBaseIngredientRecords = new Map();
  const productIngredientMap = new Map();
  const productIngredientResolution = new Map();
  let productsUsingRxnAiFallback = 0;
  let strengthParsed = 0;
  let strengthUnparsed = 0;
  let strengthMissing = 0;
  const unparsedStrengthExamples = [];
  const unresolvedProductExamples = [];
  for (const productCui of productCuis) {
    const ingredientRecords = new Map();
    const constituents = productConstituents.get(productCui);
    if (constituents?.size) {
      for (const constituentCui of constituents) {
        const resolved = resolveConstituentIngredient(constituentCui);
        const rawStrength = constituentStrengths.get(constituentCui) ?? parseConstituentStrengthFallback(conso.get(constituentCui)?.name);
        for (const ingredientCui of resolved) {
          if (!ingredientCui || !ingredientCuis.has(ingredientCui)) continue;
          if (!ingredientRecords.has(ingredientCui)) ingredientRecords.set(ingredientCui, { constituentCui, rawStrength });
        }
      }
    }
    if (!ingredientRecords.size) {
      for (const ingredientCui of directProductIngredients.get(productCui) ?? []) {
        if (!ingredientCuis.has(ingredientCui)) continue;
        if (!ingredientRecords.has(ingredientCui)) ingredientRecords.set(ingredientCui, { constituentCui: null, rawStrength: null });
      }
    }
    if (!ingredientRecords.size) {
      const aiRows = rxnAiRows.get(productCui) ?? [];
      if (aiRows.length) productsUsingRxnAiFallback += 1;
      for (const row of aiRows) {
        const ingredientCui = ingredientCuis.has(row.ingredientCui) ? row.ingredientCui : pinToIngredient.get(row.ingredientCui);
        if (!ingredientCui || !ingredientCuis.has(ingredientCui)) continue;
        if (!ingredientRecords.has(ingredientCui)) {
          ingredientRecords.set(ingredientCui, {
            constituentCui: row.constituentCui,
            rawStrength: constituentStrengths.get(row.constituentCui) ?? parseConstituentStrengthFallback(conso.get(row.constituentCui)?.name),
          });
        }
      }
    }
    productBaseIngredientRecords.set(productCui, ingredientRecords);
  }

  let productsUsingProductTradenameFallback = 0;
  function resolveProductIngredientRecords(productCui, seen = new Set()) {
    if (productIngredientResolution.has(productCui)) return productIngredientResolution.get(productCui);
    if (seen.has(productCui)) return { records: new Map(), usedProductTradenameFallback: false };
    seen.add(productCui);
    const base = productBaseIngredientRecords.get(productCui) ?? new Map();
    let records = base;
    let usedFallback = false;
    if (!base.size) {
      const merged = new Map();
      for (const fallbackCui of productTradenameFallback.get(productCui) ?? []) {
        if (!productCuis.has(fallbackCui)) continue;
        const resolved = resolveProductIngredientRecords(fallbackCui, new Set(seen));
        for (const [ingredientCui, record] of resolved.records) {
          if (!merged.has(ingredientCui)) merged.set(ingredientCui, record);
        }
      }
      if (merged.size) {
        records = merged;
        usedFallback = true;
      }
    }
    const result = { records, usedProductTradenameFallback: usedFallback };
    productIngredientResolution.set(productCui, result);
    return result;
  }

  let productsWithUnresolvedIngredients = 0;
  for (const productCui of productCuis) {
    const resolved = resolveProductIngredientRecords(productCui);
    const ingredientRecords = resolved.records;
    if (resolved.usedProductTradenameFallback) productsUsingProductTradenameFallback += 1;
    if (!ingredientRecords.size) {
      productsWithUnresolvedIngredients += 1;
      if (unresolvedProductExamples.length < 20) unresolvedProductExamples.push({ cui: productCui, name: conso.get(productCui)?.name });
    }
    for (const [ingredientCui, record] of ingredientRecords) {
      if (!record.rawStrength) {
        strengthMissing += 1;
        continue;
      }
      const parsedResult = parseStrengthResult(record.rawStrength);
      if (parsedResult.ok) strengthParsed += 1;
      else {
        strengthUnparsed += 1;
        if (unparsedStrengthExamples.length < 20) unparsedStrengthExamples.push({ cui: productCui, ingredientCui, raw: record.rawStrength, reason: parsedResult.reason });
      }
    }
    productIngredientMap.set(productCui, ingredientRecords);
  }

  return {
    entries,
    conso,
    termsByCui,
    ingredientCuis,
    productCuis,
    brandProductCuis,
    brandCuis,
    dfCuis,
    constituentCuis,
    productDoseForm,
    productBrand,
    brandIngredients,
    constituentStrengths,
    productIngredientMap,
    pinToIngredient,
    stats: {
      parsed: {
        RXNCONSO: consoResult.lines,
        RXNREL: relResult.lines,
        RXNSAT: satResult.lines,
        rxnormConsoRows: conso.size,
      },
      concepts: {
        activeIngredientConcepts: ingredientCuis.size,
        clinicalDrugConcepts: [...productCuis].filter((cui) => ['SCD', 'SCDG'].includes(conso.get(cui)?.tty)).length,
        brandedDrugConcepts: [...productCuis].filter((cui) => ['SBD', 'SBDG'].includes(conso.get(cui)?.tty)).length,
        brandNameConcepts: brandCuis.size,
        doseFormConcepts: dfCuis.size,
      },
      productsWithUnresolvedIngredients,
      unresolvedProductExamples,
      productsUsingRxnAiFallback,
      productsUsingProductTradenameFallback,
      productTradenameFallbackSources: productTradenameFallback.size,
      strengthParsed,
      strengthUnparsed,
      strengthMissing,
      unparsedStrengthExamples,
    },
  };
}

export async function importRxNorm(prisma, { resume = false, retry = false, logger = console.log } = {}) {
  const files = await discoverSourceFiles();
  const zipPath = files.rxnorm;
  const fileInfo = await fileHashes(zipPath);
  const definition = SOURCE_DEFINITIONS.rxnorm;
  const meta = await ensureSourceMetadata(prisma, definition, fileInfo.sha256);
  const { batch, completed } = await getOrCreateBatch(prisma, {
    sourceKey: definition.key,
    sourceVersionId: meta.version.id,
    inputChecksum: fileInfo.sha256,
    options: { source: 'rxnorm' },
    resume,
    retry,
  });
  if (completed) {
    logger(`RxNorm batch already completed (${batch.id}); no duplicate import performed.`);
    return { batch, skipped: true };
  }

  try {
    const parsed = await parseRxNormArchive(zipPath, { logger });
    logger(`RxNorm parsed: ${parsed.stats.parsed.RXNCONSO.toLocaleString('en-US')} RXNCONSO / ${parsed.stats.parsed.RXNREL.toLocaleString('en-US')} RXNREL / ${parsed.stats.parsed.RXNSAT.toLocaleString('en-US')} RXNSAT`);
    if (meta.license.useType === 'NON_COMMERCIAL' || meta.license.commercialUse === 'PROHIBITED') {
      throw new Error('RxNorm license unexpectedly marked restricted; refusing automatic canonical import.');
    }
    const unitIds = await ensureClinicalUnits(prisma);
    const now = new Date();
    const reviewStatus = assertImportReviewStatus('IMPORTED');

    // Resolve ingredients (normalized-name deduplicated; ambiguous names are never auto-linked).
    const ingredientResolver = await loadNameResolver(prisma, 'activeIngredient');
    const ingredientCuiToId = new Map();
    const ingredientRows = [];
    const ingredientNameById = new Map();
    const crosswalkRows = [];
    const ambiguous = [];
    const recordAmbiguous = (entityType, sourceNativeId, resolved, context) => {
      ambiguous.push({ entityType, sourceNativeId, context });
      crosswalkRows.push({
        id: deterministicId('xwalk', `RxNorm:${entityType}:${sourceNativeId}:${(resolved.candidates ?? []).map((item) => item.id).join(',')}`),
        batchId: batch.id,
        entityType,
        entityId: null,
        sourceSystem: 'RxNorm',
        sourceNativeId: String(sourceNativeId),
        targetSystem: null,
        targetId: null,
        matchClassification: 'Ambiguous Match',
        confidence: null,
        reason: resolved.reason ?? `Multiple canonical ${entityType} rows share the normalized name`,
        candidates: resolved.candidates ?? [],
        evidenceSource: resolved.evidenceSource ?? 'normalized_name',
        createdAt: now,
      });
    };
    for (const cui of [...parsed.ingredientCuis].sort((a, b) => Number(a) - Number(b))) {
      const info = parsed.conso.get(cui);
      if (!info?.name) continue;
      const proposedId = deterministicId('rxnorm_in', cui);
      const resolved = ingredientResolver.resolve(info.name, proposedId);
      if (resolved.ambiguous || !resolved.id) {
        recordAmbiguous('ActiveIngredient', cui, resolved, { name: info.name });
        continue;
      }
      ingredientCuiToId.set(cui, resolved.id);
      ingredientNameById.set(resolved.id, info.name);
      if (resolved.created) {
        ingredientRows.push({
          id: resolved.id,
          canonicalName: info.name,
          normalizedName: resolved.normalizedName,
          ingredientType: 'ACTIVE',
          description: null,
          reviewStatus,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_ingredients', ingredientRows, {
      chunkSize: 1000,
      label: 'RxNorm ingredients',
      writeChunk: async (tx, slice) => {
        const result = await tx.activeIngredient.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { activeIngredients: result.count } };
      },
    });

    // Synonyms: distinct terms attached to ingredient or ingredient-salt (PIN) CUIs.
    const synonymRows = [];
    const seenSynonyms = new Set();
    const addSynonymTerms = (conceptCui, ingredientId) => {
      for (const term of parsed.termsByCui.get(conceptCui) ?? []) {
        if (!term.term) continue;
        const normalizedName = nameMatchKey(term.term);
        if (!normalizedName) continue;
        const language = term.language ?? 'en';
        const key = `${ingredientId}|${normalizedName}|${language}`;
        if (seenSynonyms.has(key)) continue;
        seenSynonyms.add(key);
        synonymRows.push({
          id: deterministicId('rxn_syn', key),
          ingredientId,
          name: term.term,
          normalizedName,
          language,
          sourceId: meta.source.id,
          createdAt: now,
        });
      }
    };
    for (const [cui, ingredientId] of ingredientCuiToId) addSynonymTerms(cui, ingredientId);
    for (const [pinCui, ingredientCui] of parsed.pinToIngredient) {
      const ingredientId = ingredientCuiToId.get(ingredientCui);
      if (ingredientId) addSynonymTerms(pinCui, ingredientId);
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_synonyms', synonymRows, {
      chunkSize: 2000,
      label: 'RxNorm synonyms',
      writeChunk: async (tx, slice) => {
        const result = await tx.activeIngredientSynonym.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { synonyms: result.count } };
      },
    });

    // Brand names (BN concepts) and their RxNorm identifiers.
    const brandResolver = await loadNameResolver(prisma, 'drugBrand');
    const brandCuiToId = new Map();
    const brandRows = [];
    for (const cui of [...parsed.brandCuis].sort((a, b) => Number(a) - Number(b))) {
      const info = parsed.conso.get(cui);
      if (!info?.name) continue;
      const proposedId = deterministicId('rxnorm_bn', cui);
      const resolved = brandResolver.resolve(info.name, proposedId);
      if (resolved.ambiguous || !resolved.id) {
        recordAmbiguous('DrugBrand', cui, resolved, { name: info.name });
        continue;
      }
      brandCuiToId.set(cui, resolved.id);
      if (resolved.created) {
        brandRows.push({
          id: resolved.id,
          name: info.name,
          normalizedName: resolved.normalizedName,
          manufacturerId: null,
          countryCode: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    const bracketBrandIdByProductCui = new Map();
    for (const cui of parsed.brandProductCuis) {
      if (parsed.productBrand.get(cui)) continue;
      const info = parsed.conso.get(cui);
      const bracket = info?.name.match(/\[([^\]]+)\]\s*$/)?.[1];
      if (!bracket) continue;
      const key = nameMatchKey(bracket);
      if (!key) continue;
      const existingMatch = brandResolver.match(bracket);
      if (existingMatch.ids.length === 1) {
        bracketBrandIdByProductCui.set(cui, existingMatch.ids[0]);
        continue;
      }
      if (existingMatch.ids.length > 1) {
        recordAmbiguous('DrugBrand', cui, {
          candidates: existingMatch.candidates,
          reason: existingMatch.reason,
          evidenceSource: existingMatch.evidenceSource,
        }, { name: bracket });
        continue;
      }
      const proposedId = deterministicId('rxnorm_bracket_brand', key);
      const resolved = brandResolver.resolve(bracket, proposedId);
      if (resolved.ambiguous || !resolved.id) {
        recordAmbiguous('DrugBrand', cui, resolved, { name: bracket });
        continue;
      }
      bracketBrandIdByProductCui.set(cui, resolved.id);
      if (resolved.created) {
        brandRows.push({
          id: resolved.id,
          name: bracket.trim(),
          normalizedName: resolved.normalizedName,
          manufacturerId: null,
          countryCode: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_brands', brandRows, {
      chunkSize: 1000,
      label: 'RxNorm brands',
      writeChunk: async (tx, slice) => {
        const result = await tx.drugBrand.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { brands: result.count } };
      },
    });

    // Dose forms referenced by imported products.
    const formResolver = await loadNameResolver(prisma, 'drugDosageForm');
    const formCuiToId = new Map();
    const formRows = [];
    const usedDfCuis = new Set(parsed.productDoseForm.values());
    for (const cui of [...usedDfCuis].sort((a, b) => Number(a) - Number(b))) {
      const info = parsed.conso.get(cui);
      if (!info?.name) continue;
      const proposedId = deterministicId('rxnorm_df', cui);
      const resolved = formResolver.resolve(info.name, proposedId);
      if (resolved.ambiguous || !resolved.id) {
        recordAmbiguous('DrugDosageForm', cui, resolved, { name: info.name });
        continue;
      }
      formCuiToId.set(cui, resolved.id);
      if (resolved.created) {
        formRows.push({
          id: resolved.id,
          code: `RXNORM_DF_${cui}`,
          name: info.name,
          normalizedName: resolved.normalizedName,
          createdAt: now,
        });
      }
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_dose_forms', formRows, {
      chunkSize: 1000,
      label: 'RxNorm dose forms',
      writeChunk: async (tx, slice) => {
        const result = await tx.drugDosageForm.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { doseForms: result.count } };
      },
    });
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_crosswalk_candidates', crosswalkRows, {
      chunkSize: 1000,
      label: 'RxNorm crosswalk candidates',
      writeChunk: async (tx, slice) => {
        const result = await tx.clinicalCrosswalkCandidate.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { crosswalkCandidates: result.count } };
      },
    });

    // Route lookup for dose forms.
    const routes = await ensureRoutes(prisma);
    const routeByCode = new Map([...routes.entries()].map(([code, id]) => [code, id]));
    const { normalizeRoute } = await import('./pipeline.mjs');
    const formRouteById = new Map();
    for (const [dfCui, formId] of formCuiToId) {
      const formName = parsed.conso.get(dfCui)?.name ?? '';
      const routeCode = normalizeRoute(formName);
      if (routeCode && routeByCode.has(routeCode)) formRouteById.set(formId, routeByCode.get(routeCode));
    }

    // Products (SCD/SCDG/SBD/SBDG).
    const productRows = [];
    const productBrandIdByProductCui = new Map();
    const productDfIdByProductCui = new Map();
    for (const cui of [...parsed.productCuis].sort((a, b) => Number(a) - Number(b))) {
      const info = parsed.conso.get(cui);
      if (!info?.name) continue;
      const dfCui = parsed.productDoseForm.get(cui);
      const dfId = dfCui ? formCuiToId.get(dfCui) ?? null : null;
      if (dfId) productDfIdByProductCui.set(cui, dfId);
      const bnCui = parsed.productBrand.get(cui);
      let brandId = bnCui ? brandCuiToId.get(bnCui) ?? null : null;
      if (!brandId) brandId = bracketBrandIdByProductCui.get(cui) ?? null;
      if (brandId) productBrandIdByProductCui.set(cui, brandId);
      const ingredientCount = [...(parsed.productIngredientMap.get(cui)?.keys() ?? [])].filter((ingredientCui) => ingredientCuiToId.has(ingredientCui)).length;
      const kind = BRANDED_PRODUCT_TYPES.has(info.tty) ? 'BRAND' : ingredientCount > 1 ? 'COMBINATION' : 'GENERIC';
      productRows.push({
        id: deterministicId('rxnorm_prod', cui),
        canonicalName: info.name,
        normalizedName: nameMatchKey(info.name),
        kind,
        dosageFormId: dfId,
        routeId: dfId ? formRouteById.get(dfId) ?? null : null,
        manufacturerId: null,
        brandId,
        packageDescription: null,
        countryCode: null,
        reviewStatus,
        createdAt: now,
        updatedAt: now,
      });
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_products', productRows, {
      chunkSize: 1000,
      label: 'RxNorm products',
      writeChunk: async (tx, slice) => {
        const existingRows = await tx.drugProduct.findMany({
          where: { id: { in: slice.map((row) => row.id) } },
          select: { id: true, canonicalName: true, normalizedName: true, kind: true, dosageFormId: true, routeId: true, brandId: true },
        });
        const existingById = new Map(existingRows.map((row) => [row.id, row]));
        const toCreate = slice.filter((row) => !existingById.has(row.id));
        let updated = 0;
        for (const row of slice) {
          const existing = existingById.get(row.id);
          if (!existing) continue;
          const changed = existing.canonicalName !== row.canonicalName
            || existing.normalizedName !== row.normalizedName
            || existing.kind !== row.kind
            || (existing.dosageFormId ?? null) !== (row.dosageFormId ?? null)
            || (existing.routeId ?? null) !== (row.routeId ?? null)
            || (existing.brandId ?? null) !== (row.brandId ?? null);
          if (!changed) continue;
          await tx.drugProduct.update({
            where: { id: row.id },
            data: {
              canonicalName: row.canonicalName,
              normalizedName: row.normalizedName,
              kind: row.kind,
              dosageFormId: row.dosageFormId ?? null,
              routeId: row.routeId ?? null,
              brandId: row.brandId ?? null,
            },
          });
          updated += 1;
        }
        let created = 0;
        if (toCreate.length) created = (await tx.drugProduct.createMany({ data: toCreate, skipDuplicates: true })).count;
        return {
          recordsCreated: created,
          recordsUpdated: updated,
          recordsSkipped: slice.length - created - updated,
          stats: { drugProducts: created, drugProductsUpdated: updated },
        };
      },
    });

    // Product-ingredient relations including parsed strengths and units.
    const productIngredientRows = [];
    const productRouteRows = [];
    for (const row of productRows) {
      if (row.routeId) {
        productRouteRows.push({
          id: deterministicId('rxn_pr', `${row.id}:${row.routeId}`),
          productId: row.id,
          routeId: row.routeId,
          rawRoute: null,
          isPrimary: true,
          createdAt: now,
        });
      }
    }
    let strengthParsedFinal = 0;
    let strengthUnparsedFinal = 0;
    let strengthMissingFinal = 0;
    const unparsedExamples = [];
    let unresolvedProductCount = 0;
    for (const cui of [...parsed.productCuis].sort((a, b) => Number(a) - Number(b))) {
      const productId = deterministicId('rxnorm_prod', cui);
      const records = parsed.productIngredientMap.get(cui) ?? new Map();
      if (!records.size) unresolvedProductCount += 1;
      for (const [ingredientCui, record] of records) {
        const ingredientId = ingredientCuiToId.get(ingredientCui);
        if (!ingredientId) continue;
        let strengthValue = null;
        let strengthUnitId = null;
        let basisValue = null;
        let basisUnitId = null;
        let strengthKind = 'UNKNOWN';
        let strengthParseReason = null;
        if (!record.rawStrength) {
          strengthMissingFinal += 1;
          strengthParseReason = 'MISSING';
        } else {
          const strengthResult = parseStrengthResult(record.rawStrength);
          const strength = strengthResult.ok ? strengthResult.parsed : null;
          const inRange = strength
            && strength.strengthValue < 1e8
            && (strength.basisValue === null || strength.basisValue < 1e8);
          if (strength && inRange && unitIds.has(strength.strengthUnitCode)) {
            strengthParsedFinal += 1;
            strengthValue = strength.strengthValue;
            strengthUnitId = unitIds.get(strength.strengthUnitCode);
            basisValue = strength.basisValue;
            strengthKind = strength.strengthKind;
            if (strength.basisUnitCode && unitIds.has(strength.basisUnitCode)) basisUnitId = unitIds.get(strength.basisUnitCode);
          } else {
            strengthUnparsedFinal += 1;
            strengthParseReason = strengthResult.ok ? (inRange ? 'UNIT_NOT_SEEDED' : 'OUT_OF_RANGE') : strengthResult.reason;
            if (unparsedExamples.length < 20) {
              unparsedExamples.push({ productCui: cui, ingredientCui, raw: record.rawStrength, reason: strengthParseReason });
            }
          }
        }
        productIngredientRows.push({
          id: deterministicId('rxn_dpi', `${cui}:${ingredientCui}`),
          productId,
          ingredientId,
          strengthValue,
          strengthUnitId,
          basisValue,
          basisUnitId,
          strengthRaw: record.rawStrength ?? null,
          strengthKind,
          strengthParseReason,
          createdAt: now,
        });
      }
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_product_routes', productRouteRows, {
      chunkSize: 1000,
      label: 'RxNorm product routes',
      writeChunk: async (tx, slice) => {
        const result = await tx.drugProductRoute.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { productRoutes: result.count } };
      },
    });
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_product_ingredients', productIngredientRows, {
      chunkSize: 1000,
      label: 'RxNorm product ingredients',
      writeChunk: async (tx, slice) => {
        const existingRows = await tx.drugProductIngredient.findMany({
          where: { id: { in: slice.map((row) => row.id) } },
          select: {
            id: true,
            strengthValue: true,
            strengthUnitId: true,
            basisValue: true,
            basisUnitId: true,
            strengthRaw: true,
            strengthKind: true,
            strengthParseReason: true,
          },
        });
        const existingById = new Map(existingRows.map((row) => [row.id, row]));
        const toCreate = slice.filter((row) => !existingById.has(row.id));
        const numEqual = (a, b) => (a === null || a === undefined ? null : Number(a)) === (b === null || b === undefined ? null : Number(b));
        let updated = 0;
        for (const row of slice) {
          const existing = existingById.get(row.id);
          if (!existing) continue;
          const changed = !numEqual(existing.strengthValue, row.strengthValue)
            || (existing.strengthUnitId ?? null) !== (row.strengthUnitId ?? null)
            || !numEqual(existing.basisValue, row.basisValue)
            || (existing.basisUnitId ?? null) !== (row.basisUnitId ?? null)
            || (existing.strengthRaw ?? null) !== (row.strengthRaw ?? null)
            || (existing.strengthKind ?? 'UNKNOWN') !== (row.strengthKind ?? 'UNKNOWN')
            || (existing.strengthParseReason ?? null) !== (row.strengthParseReason ?? null);
          if (!changed) continue;
          await tx.drugProductIngredient.update({
            where: { id: row.id },
            data: {
              strengthValue: row.strengthValue,
              strengthUnitId: row.strengthUnitId,
              basisValue: row.basisValue,
              basisUnitId: row.basisUnitId,
              strengthRaw: row.strengthRaw,
              strengthKind: row.strengthKind,
              strengthParseReason: row.strengthParseReason,
            },
          });
          updated += 1;
        }
        let created = 0;
        if (toCreate.length) created = (await tx.drugProductIngredient.createMany({ data: toCreate, skipDuplicates: true })).count;
        return {
          recordsCreated: created,
          recordsUpdated: updated,
          recordsSkipped: slice.length - created - updated,
          stats: { productIngredients: created, productIngredientsUpdated: updated },
        };
      },
    });

    // Source identifiers for provenance.
    const identifierRows = [];
    for (const [cui, ingredientId] of ingredientCuiToId) {
      identifierRows.push({
        id: deterministicId('sri', `${meta.source.id}:ActiveIngredient:RXCUI:${cui}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        entityType: 'ActiveIngredient',
        entityId: ingredientId,
        externalId: `RXCUI:${cui}`,
        isPrimary: true,
        sourceUrl: definition.sourceUrl,
        recordChecksum: null,
        importedAt: now,
      });
    }
    for (const [cui, brandId] of brandCuiToId) {
      identifierRows.push({
        id: deterministicId('sri', `${meta.source.id}:DrugBrand:RXCUI:${cui}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        entityType: 'DrugBrand',
        entityId: brandId,
        externalId: `RXCUI:${cui}`,
        isPrimary: true,
        sourceUrl: definition.sourceUrl,
        recordChecksum: null,
        importedAt: now,
      });
    }
    for (const cui of parsed.productCuis) {
      identifierRows.push({
        id: deterministicId('sri', `${meta.source.id}:DrugProduct:RXCUI:${cui}`),
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        entityType: 'DrugProduct',
        entityId: deterministicId('rxnorm_prod', cui),
        externalId: `RXCUI:${cui}`,
        isPrimary: true,
        sourceUrl: definition.sourceUrl,
        recordChecksum: null,
        importedAt: now,
      });
    }
    await writeChunksWithCheckpoint(prisma, batch, 'rxnorm_identifiers', identifierRows, {
      chunkSize: 1000,
      label: 'RxNorm source identifiers',
      writeChunk: async (tx, slice) => {
        const result = await tx.sourceRecordIdentifier.createMany({ data: slice, skipDuplicates: true });
        return { recordsCreated: result.count, recordsSkipped: slice.length - result.count, stats: { sourceIdentifiers: result.count } };
      },
    });

    // Source document for archive provenance.
    const docId = deterministicId('cdoc', `${meta.source.id}:${path.basename(zipPath)}`);
    await prisma.clinicalSourceDocument.upsert({
      where: { sourceId_externalId: { sourceId: meta.source.id, externalId: path.basename(zipPath) } },
      update: { checksum: fileInfo.sha256, metadata: { entries: parsed.entries.length, parsed: parsed.stats.parsed } },
      create: {
        id: docId,
        sourceId: meta.source.id,
        sourceVersionId: meta.version.id,
        licenseId: meta.license.id,
        externalId: path.basename(zipPath),
        title: 'RxNorm Full Prescribe RRF archive',
        documentType: 'RXNorm_RRF_ARCHIVE',
        language: 'en',
        countryCode: 'US',
        checksum: fileInfo.sha256,
        retrievedAt: now,
        metadata: { entries: parsed.entries.length, parsed: parsed.stats.parsed },
      },
    });

    if (parsed.stats.productsWithUnresolvedIngredients > 0) {
      await recordImportError(prisma, batch.id, {
        severity: 'WARNING',
        entityType: 'DrugProduct',
        errorCode: 'RXNorm_PRODUCT_WITHOUT_INGREDIENT',
        message: `${parsed.stats.productsWithUnresolvedIngredients} RxNorm products have no resolvable ingredient relation`,
        details: { examples: parsed.stats.unresolvedProductExamples },
      });
    }

    const finalSummary = {
      parsed: parsed.stats.parsed,
      concepts: parsed.stats.concepts,
      stats: {
        activeIngredients: ingredientRows.length,
        synonyms: synonymRows.length,
        brands: brandRows.length,
        doseForms: formRows.length,
        drugProducts: productRows.length,
        productIngredients: productIngredientRows.length,
        sourceIdentifiers: identifierRows.length,
        productsWithUnresolvedIngredients: unresolvedProductCount,
        productsUsingRxnAiFallback: parsed.stats.productsUsingRxnAiFallback,
        productsUsingProductTradenameFallback: parsed.stats.productsUsingProductTradenameFallback,
        productRoutes: productRouteRows.length,
        ambiguousMatches: ambiguous.length,
        crosswalkCandidates: crosswalkRows.length,
        strengthParsed: strengthParsedFinal,
        strengthUnparsed: strengthUnparsedFinal,
        strengthMissing: strengthMissingFinal,
        unparsedStrengthExamples: unparsedExamples,
      },
    };
    const finished = await finishBatch(prisma, batch, { status: unresolvedProductCount > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED', summaryPatch: finalSummary });
    logger(`RxNorm import finished: ${finished.status}`);
    return { batch: finished, skipped: false, summary: finalSummary };
  } catch (error) {
    await failBatch(prisma, batch, error);
    throw error;
  }
}
