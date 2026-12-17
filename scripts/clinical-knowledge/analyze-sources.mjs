import { createReadStream } from 'node:fs';
import { readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { listZipEntries, openZipEntry, readZipEntry } from './archive.mjs';
import { nameMatchKey, parseCsv, parseJsonArrayField, parseRrf, parseXlsxSharedStrings, parseXlsxWorksheet } from './parsers.mjs';

const execFileAsync = promisify(execFile);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
const dataRoot = path.resolve(repoRoot, '..', 'Clinical Knowledge');
const reportDir = path.join(repoRoot, 'docs', 'clinical-knowledge');
const EXPECTED_RXNORM_MD5 = '39d54c59bc981c02b063b8f053d0bcc4';
const nowIso = () => new Date().toISOString();
const hashCache = new Map();

async function walkFiles(directory) {
  const output = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const absolutePath = path.join(directory, item.name);
    if (item.isDirectory()) output.push(...await walkFiles(absolutePath));
    else if (item.isFile()) output.push(absolutePath);
  }
  return output.sort((a, b) => a.localeCompare(b));
}

async function hashes(file) {
  if (hashCache.has(file)) return hashCache.get(file);
  const promise = (async () => {
  const sha256 = createHash('sha256');
  const md5 = createHash('md5');
  for await (const chunk of createReadStream(file)) {
    sha256.update(chunk);
    md5.update(chunk);
  }
  return { sha256: sha256.digest('hex'), md5: md5.digest('hex') };
  })();
  hashCache.set(file, promise);
  return promise;
}

function cleanFile(file) {
  return path.relative(dataRoot, file).split(path.sep).join('/');
}

function summarizeValues(map, limit = 30) {
  return Object.fromEntries([...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit));
}

async function entriesBySuffix(zipPath, suffixes = []) {
  const entries = await listZipEntries(zipPath);
  return { entries, selected: entries.filter((entry) => suffixes.some((suffix) => entry.name.endsWith(suffix))) };
}

async function processRxNorm(file) {
  const nameTypes = new Map();
  const sources = new Map();
  const relationTypes = new Map();
  const relationshipAttributes = new Map();
  const attributes = new Map();
  const ingredientNames = new Set();
  const normalizedNames = new Map();
  const entityCounts = { activeIngredientConcepts: 0, clinicalDrugConcepts: 0, brandedDrugConcepts: 0, drugFormConcepts: 0 };
  const checks = {};
  const { entries, selected } = await entriesBySuffix(file, ['RXNCONSO.RRF', 'RXNREL.RRF', 'RXNSAT.RRF']);
  for (const required of ['RXNCONSO.RRF', 'RXNREL.RRF', 'RXNSAT.RRF']) {
    if (selected.filter((entry) => entry.name.endsWith(required)).length !== 1) throw new Error(`RxNorm archive must contain exactly one ${required}`);
  }
  const consoEntry = selected.find((entry) => entry.name.endsWith('RXNCONSO.RRF'));
  const conso = await openZipEntry(file, consoEntry);
  checks.RXNCONSO = await parseRrf(conso.stream, (fields) => {
    // 2026 RXNCONSO.RRF: RXCUI|LAT|TS|LUI|STT|SUI|ISPREF|RXAUI|SAUI|SCUI|SDUI|SAB|TTY|CODE|STR|SRL|SUPPRESS|CVF
    const cui = fields[0];
    const source = fields[11];
    const tty = fields[12];
    const term = fields[14] ?? '';
    if (tty) nameTypes.set(tty, (nameTypes.get(tty) ?? 0) + 1);
    if (source) sources.set(source, (sources.get(source) ?? 0) + 1);
    if (source === 'RXNORM' && tty === 'IN' && term) {
      entityCounts.activeIngredientConcepts += 1;
      ingredientNames.add(nameMatchKey(term));
    }
    if (source === 'RXNORM' && ['SCD', 'SCDG'].includes(tty)) entityCounts.clinicalDrugConcepts += 1;
    if (source === 'RXNORM' && ['SBD', 'SBDG'].includes(tty)) entityCounts.brandedDrugConcepts += 1;
    if (source === 'RXNORM' && ['SCDF', 'SBDF', 'SCDP', 'SBDP'].includes(tty)) entityCounts.drugFormConcepts += 1;
    if (source === 'RXNORM' && term) {
      const key = nameMatchKey(term);
      if (key) normalizedNames.set(key, (normalizedNames.get(key) ?? 0) + 1);
    }
    if (!cui || !source || !tty || !term) return;
  });
  await conso.complete;

  const relEntry = selected.find((entry) => entry.name.endsWith('RXNREL.RRF'));
  const rel = await openZipEntry(file, relEntry);
  checks.RXNREL = await parseRrf(rel.stream, (fields) => {
    const relType = fields[3] ?? '';
    const rela = fields[7] ?? '';
    if (relType) relationTypes.set(relType, (relationTypes.get(relType) ?? 0) + 1);
    if (rela) relationshipAttributes.set(rela, (relationshipAttributes.get(rela) ?? 0) + 1);
  });
  await rel.complete;

  const satEntry = selected.find((entry) => entry.name.endsWith('RXNSAT.RRF'));
  const sat = await openZipEntry(file, satEntry);
  checks.RXNSAT = await parseRrf(sat.stream, (fields) => {
    const attribute = fields[8] ?? '';
    if (attribute) attributes.set(attribute, (attributes.get(attribute) ?? 0) + 1);
  });
  await sat.complete;

  let verifiedOtherEntries = 0;
  let verifiedOtherBytes = 0;
  for (const entry of entries) {
    if (selected.includes(entry)) continue;
    const opened = await openZipEntry(file, entry);
    let size = 0;
    for await (const chunk of opened.stream) size += chunk.length;
    await opened.complete;
    verifiedOtherEntries += 1;
    verifiedOtherBytes += size;
  }

  const checksum = await hashes(file);
  return {
    version: 'Current Prescribable Content 2026-12-07',
    license: 'NLM Current Prescribable Content subset: no license required/public domain; NLM attribution requested. RxNorm is US-centric and not a Yemen registration or availability source.',
    checksum,
    checksumMatchesOfficialMd5: checksum.md5.toLowerCase() === EXPECTED_RXNORM_MD5,
    archive: { entries: entries.length, verifiedOtherEntries, verifiedOtherUncompressedBytes: verifiedOtherBytes, allRequiredRrfEntriesCrcVerified: true },
    records: {
      rrf: checks,
      conceptTypes: summarizeValues(nameTypes),
      sourceVocabularies: summarizeValues(sources),
      relationshipTypes: summarizeValues(relationTypes),
      relationshipAttributes: summarizeValues(relationshipAttributes),
      attributeTypes: summarizeValues(attributes),
      concepts: entityCounts,
      uniqueNormalizedRxNormTermKeys: normalizedNames.size,
      normalizedNameCollisionKeys: [...normalizedNames.values()].filter((count) => count > 1).length,
    },
    _ingredientNameKeys: ingredientNames,
  };
}

async function processOpenFda(file, family) {
  const entries = await listZipEntries(file);
  const jsonEntries = entries.filter((entry) => entry.name.toLowerCase().endsWith('.json'));
  if (jsonEntries.length !== 1) throw new Error(`${family} ZIP must contain exactly one JSON file`);
  const opened = await openZipEntry(file, jsonEntries[0]);
  const counts = {
    records: 0,
    missingExternalId: 0,
    products: 0,
    ingredients: 0,
    packagingRecords: 0,
    sectionOccurrences: {},
    routes: {},
    dosageForms: {},
    marketingCategories: {},
    productTypes: {},
    drugApplications: {},
  };
  const sectionKeys = [
    'active_ingredient', 'indications_and_usage', 'dosage_and_administration', 'contraindications',
    'warnings_and_cautions', 'adverse_reactions', 'drug_interactions', 'use_in_specific_populations',
    'pregnancy', 'pediatric_use', 'renal_impairment', 'hepatic_impairment',
    'drug_and_or_laboratory_test_interactions', 'boxed_warning',
  ];
  const seenLabelIds = new Set();
  const labelDuplicates = { setIds: 0, rowIds: 0 };
  const result = await parseJsonArrayField(opened.stream, 'results', async (record) => {
    counts.records += 1;
    if (family === 'drugsfda') {
      const applicationNumber = record.application_number;
      if (!applicationNumber) counts.missingExternalId += 1;
      if (applicationNumber) counts.drugApplications[applicationNumber.slice(0, 2)] = (counts.drugApplications[applicationNumber.slice(0, 2)] ?? 0) + 1;
      for (const product of record.products ?? []) {
        counts.products += 1;
        counts.routes[product.route ?? 'UNKNOWN'] = (counts.routes[product.route ?? 'UNKNOWN'] ?? 0) + 1;
        counts.dosageForms[product.dosage_form ?? 'UNKNOWN'] = (counts.dosageForms[product.dosage_form ?? 'UNKNOWN'] ?? 0) + 1;
        counts.ingredients += (product.active_ingredients ?? []).length;
      }
    } else if (family === 'ndc') {
      if (!record.product_ndc) counts.missingExternalId += 1;
      counts.ingredients += (record.active_ingredients ?? []).length;
      counts.packagingRecords += (record.packaging ?? []).length;
      const route = Array.isArray(record.route) ? record.route.join('|') : record.route ?? 'UNKNOWN';
      counts.routes[route] = (counts.routes[route] ?? 0) + 1;
      counts.dosageForms[record.dosage_form ?? 'UNKNOWN'] = (counts.dosageForms[record.dosage_form ?? 'UNKNOWN'] ?? 0) + 1;
      counts.marketingCategories[record.marketing_category ?? 'UNKNOWN'] = (counts.marketingCategories[record.marketing_category ?? 'UNKNOWN'] ?? 0) + 1;
      counts.productTypes[record.product_type ?? 'UNKNOWN'] = (counts.productTypes[record.product_type ?? 'UNKNOWN'] ?? 0) + 1;
    } else {
      if (!record.set_id) counts.missingExternalId += 1;
      const primary = record.set_id || record.id;
      if (primary && seenLabelIds.has(primary)) labelDuplicates.setIds += 1;
      if (primary) seenLabelIds.add(primary);
      if (record.id && seenLabelIds.has(`row:${record.id}`)) labelDuplicates.rowIds += 1;
      if (record.id) seenLabelIds.add(`row:${record.id}`);
      for (const section of sectionKeys) {
        if (record[section]?.some((item) => typeof item === 'string' && item.trim())) counts.sectionOccurrences[section] = (counts.sectionOccurrences[section] ?? 0) + 1;
      }
    }
  });
  await opened.complete;
  const checksum = await hashes(file);
  return {
    version: 'Downloaded openFDA source snapshot (release date not embedded in the supplied archive)',
    license: 'FDA data generally public domain/CC0 unless specific third-party content is identified; retain FDA attribution and source-specific restrictions. NDC or Drugs@FDA records do not establish Yemen registration or market availability.',
    checksum,
    archive: { entries: entries.length, jsonEntries: jsonEntries.length, uncompressedBytes: jsonEntries[0].uncompressedSize, crcVerified: true },
    records: { ...counts, sectionsSeen: Object.keys(counts.sectionOccurrences).length, parser: result, duplicateLabelIdentifiers: labelDuplicates },
  };
}

async function processDdinter(files, ingredientNameKeys) {
  const groups = {};
  const seenPairs = new Map();
  let totalRows = 0;
  let matched = 0;
  let partial = 0;
  let unmatched = 0;
  let duplicates = 0;
  let reversedPairs = 0;
  const severities = {};
  for (const file of files) {
    const rows = parseCsv(createReadStream(file));
    let headers;
    let groupRows = 0;
    for await (const values of rows) {
      if (!headers) {
        headers = values;
        const required = ['DDInterID_A', 'Drug_A', 'DDInterID_B', 'Drug_B', 'Level'];
        if (required.some((name) => !headers.includes(name))) throw new Error(`Unexpected DDInter headers in ${cleanFile(file)}: ${headers.join(',')}`);
        continue;
      }
      if (!values.some((value) => value !== '')) continue;
      groupRows += 1;
      totalRows += 1;
      const record = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']));
      const a = nameMatchKey(record.Drug_A);
      const b = nameMatchKey(record.Drug_B);
      const hasA = ingredientNameKeys.has(a);
      const hasB = ingredientNameKeys.has(b);
      if (hasA && hasB) matched += 1;
      else if (hasA || hasB) partial += 1;
      else unmatched += 1;
      const canonical = [a, b].sort().join('::');
      const original = `${a}::${b}`;
      if (seenPairs.has(canonical)) {
        duplicates += 1;
        if (seenPairs.get(canonical) !== original) reversedPairs += 1;
      } else seenPairs.set(canonical, original);
      severities[record.Level] = (severities[record.Level] ?? 0) + 1;
    }
    groups[path.basename(file)] = { rows: groupRows, headers, encoding: 'UTF-8 (strict UTF-8 parser accepted the file)' };
  }
  return {
    version: 'Supplied DDInter CSV snapshot (release date not embedded in the supplied files)',
    license: 'CC BY-NC-SA 4.0; NON-COMMERCIAL; attribution and share-alike required. Do not reuse commercially without separate permission.',
    records: { files: groups, totalRows, exactNameMatchedBothIngredients: matched, exactNameMatchedOneIngredient: partial, unmatchedByExactRxNormIngredientName: unmatched, duplicatePairs: duplicates, reversedDuplicatePairs: reversedPairs, severity: severities },
  };
}

async function processAtcWorkbook(file) {
  const entries = await listZipEntries(file);
  const sharedEntry = entries.find((entry) => entry.name === 'xl/sharedStrings.xml');
  const sharedStrings = sharedEntry ? parseXlsxSharedStrings((await readZipEntry(file, sharedEntry)).toString('utf8')) : [];
  const sheetEntries = entries.filter((entry) => /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name)).sort((a, b) => Number(a.name.match(/sheet(\d+)/)[1]) - Number(b.name.match(/sheet(\d+)/)[1]));
  const sheets = [];
  let allRows = 0;
  let identifiedAtcCodes = 0;
  let dddValues = 0;
  let changesMentions = 0;
  for (const entry of sheetEntries) {
    const opened = await readZipEntry(file, entry);
    const parsedRows = parseXlsxWorksheet(opened.toString('utf8'), sharedStrings).filter((row) => row.some((cell) => String(cell).trim().length));
    const header = parsedRows[0] ?? [];
    const body = parsedRows.slice(1);
    const codes = new Set();
    let sheetDdds = 0;
    let changeRows = 0;
    for (const row of body) {
      for (const cell of row) {
        if (/^[A-Z]\d{2}[A-Z]{2}(\d{2})?$/.test(String(cell).trim())) codes.add(String(cell).trim());
        if (/^\d+(?:\.\d+)?$/.test(String(cell).trim())) sheetDdds += 1;
        if (/change|new|delete|alter|revision|added|removed/i.test(String(cell))) changeRows += 1;
      }
    }
    allRows += body.length;
    identifiedAtcCodes += codes.size;
    dddValues += sheetDdds;
    changesMentions += changeRows;
    sheets.push({ name: entry.name, rows: body.length, columns: Math.max(header.length, ...body.map((row) => row.length)), header: header.slice(0, 20), uniqueAtcCodeTokens: codes.size, numericCells: sheetDdds, rowsWithChangeKeywords: changeRows });
  }
  const checksum = await hashes(file);
  return {
    version: 'WHO ATC/DDD new codes and alterations 2026 workbook; update file only, not a complete ATC hierarchy',
    license: 'WHO attribution and applicable WHO publication terms required; commercial reuse must be checked against the specific document terms.',
    checksum,
    archive: { entries: entries.length, worksheets: sheetEntries.length, crcVerifiedForParsedWorksheets: true },
    records: { totalDataRows: allRows, uniqueAtcCodeTokensAcrossSheets: identifiedAtcCodes, numericCellsAcrossSheets: dddValues, rowsWithChangeKeywords: changesMentions, sheets },
  };
}

async function pdfMetadata(file) {
  let info = {};
  try {
    const { stdout } = await execFileAsync('pdfinfo', [file], { maxBuffer: 1024 * 1024 });
    for (const line of stdout.split(/\r?\n/)) {
      const match = line.match(/^([^:]+):\s*(.*)$/);
      if (match) info[match[1].trim()] = match[2].trim();
    }
  } catch {
    info.pdfinfo = 'unavailable';
  }
  let textExtraction = { status: 'UNAVAILABLE', reason: 'pdftotext was not found in the current environment' };
  try {
    const { stdout } = await execFileAsync('pdftotext', ['-layout', file, '-'], { maxBuffer: 1024 * 1024 });
    const normalized = stdout.replace(/\s+/g, ' ').trim();
    textExtraction = { status: normalized.length ? 'EXTRACTED' : 'EMPTY', characters: normalized.length, sample: normalized.slice(0, 400) };
  } catch (error) {
    if (error.code !== 'ENOENT') textExtraction = { status: 'FAILED', reason: error.message.slice(0, 200) };
  }
  const checksum = await hashes(file);
  const fileStat = await stat(file);
  return { file: cleanFile(file), sizeBytes: fileStat.size, checksum, pdf: info, textExtraction };
}

async function discoverSources(files) {
  const base = files.map((file) => ({ file, name: path.basename(file) }));
  const single = (predicate, label) => {
    const matches = base.filter(({ name }) => predicate(name));
    if (matches.length !== 1) throw new Error(`Expected one ${label}, found ${matches.length}`);
    return matches[0].file;
  };
  const labels = base.filter(({ name }) => /^drug-label-\d{4}-of-0014\.json\.zip$/i.test(name)).map(({ file }) => file).sort();
  const ddinter = base.filter(({ name }) => /^ddinter_downloads_code_(?:A|B|D|H|L|P|R|V)\.csv$/i.test(name)).map(({ file }) => file).sort();
  const pdfs = base.filter(({ name }) => name.toLowerCase().endsWith('.pdf'));
  const findPdf = (predicate, label) => {
    const matches = pdfs.filter(({ name }) => predicate(name.toLowerCase()));
    if (matches.length !== 1) throw new Error(`Expected one ${label}, found ${matches.length}`);
    return matches[0].file;
  };
  return {
    rxnorm: single((name) => /^RxNorm_full_prescribe_12072026\.zip$/i.test(name), 'RxNorm CPSC archive'),
    drugsfda: single((name) => /^drug-drugsfda-0001-of-0001\.json\.zip$/i.test(name), 'openFDA Drugs@FDA archive'),
    ndc: single((name) => /^drug-ndc-0001-of-0001\.json\.zip$/i.test(name), 'openFDA NDC archive'),
    labels,
    ddinter,
    atcWorkbook: single((name) => /ATC_DDD_new and alterations 2026_final\.xlsx/i.test(name), 'WHO ATC/DDD workbook'),
    atcGuidelines: findPdf((name) => /2026 guidelines for atc classification and ddd assignment/i.test(name), 'WHO ATC/DDD 2026 guidelines PDF'),
    yemen2019: findPdf((name) => /national essential medicines list 2019/i.test(name), 'WHO Yemen NEML 2019 PDF'),
    yemen2024: findPdf((name) => /treatment.*2024|2024.*treatment/i.test(name), 'Yemen Treatment Guidelines 2024 PDF'),
    yemen2023: findPdf((name) => /2023|7 إلى 12 فبراير 2023/i.test(name) && /قائمة|list/i.test(name), 'Yemen essential medicines list 2023 PDF'),
    yemenPolicy: findPdf((name) => /السياسة الدوائية في اليمن/i.test(name), 'Yemen pharmaceutical policy PDF'),
  };
}

async function analyzePdf(file, source, version, license, countryCode) {
  return { version, license, ...await pdfMetadata(file), source, countryCode, records: { structuredRecords: 0, imported: false } };
}

function markdownReport(report) {
  const lines = [
    '# NABD Clinical Knowledge — source processing report',
    '',
    `Generated: ${report.generatedAt}`,
    '',
    `Input directory: \`${report.inputDirectory}\``,
    '',
    '> This is an offline parse and integrity report. It is not a clinical approval, local drug registration, availability confirmation, or database import report.',
    '',
    '## Summary',
    '',
    `- Found files: ${report.inventory.fileCount}`,
    `- ZIP archives CRC-validated: ${report.inventory.zipArchivesValidated}`,
    `- Source records parsed: ${report.summary.parsedSourceRecords.toLocaleString('en-US')}`,
    `- Database records imported: 0 (database target has not been verified as non-production)`,
    `- Yemen PDF text extraction: ${report.summary.yemenPdfExtraction}`,
    '',
    '## Sources',
    '',
    '| Source | Version | Files | Records parsed | Integrity |',
    '| --- | --- | ---: | ---: | --- |',
  ];
  for (const [id, source] of Object.entries(report.sources)) {
    const fileCount = source.files?.length ?? 1;
    const recordCount = source.records?.totalRows ?? source.records?.records ?? source.records?.totalDataRows ?? source.records?.structuredRecords ?? source.records?.rrf?.RXNCONSO?.lines ?? '—';
    const integrity = source.checksumMatchesOfficialMd5 === true ? 'official MD5 matches' : source.checksumMatchesOfficialMd5 === false ? 'official MD5 mismatch' : source.archive?.crcVerified || source.archive?.allRequiredRrfEntriesCrcVerified ? 'CRC checked' : source.integrity ?? 'metadata only';
    lines.push(`| ${id} | ${source.version ?? 'snapshot metadata unavailable'} | ${fileCount} | ${typeof recordCount === 'number' ? recordCount.toLocaleString('en-US') : recordCount} | ${integrity} |`);
  }
  lines.push('', '## Detailed reports', '');
  for (const [id, source] of Object.entries(report.sources)) {
    lines.push(`### ${id}`, '', `- Version: ${source.version ?? 'not encoded in file'}`, `- License: ${source.license ?? 'Needs source-specific review'}`);
    if (source.checksum) lines.push(`- SHA-256: \`${source.checksum.sha256}\``);
    if (source.checksumMatchesOfficialMd5 !== undefined) lines.push(`- Official MD5 matches: ${source.checksumMatchesOfficialMd5 ? 'yes' : 'no'}`);
    if (source.records) lines.push('- Parse summary: `' + JSON.stringify(source.records) + '`');
    if (source.files) lines.push(`- Files: ${source.files.map((file) => `\`${file.file}\``).join(', ')}`);
    if (source.textExtraction) lines.push(`- PDF text extraction: ${source.textExtraction.status}${source.textExtraction.reason ? ` — ${source.textExtraction.reason}` : ''}`);
    lines.push('');
  }
  lines.push('## Known limitations and safety', '',
    '- The RxNorm Current Prescribable Content is a US-oriented subset, not a Yemeni registration or availability catalog.',
    '- openFDA NDC listing is not proof of FDA approval, current market availability, or Yemen registration.',
    '- DDInter exact-name matching is a first-pass candidate match only; unresolved/partial matches require review. DDInter carries a non-commercial CC BY-NC-SA 4.0 license.',
    '- The WHO 2026 ATC workbook contains updates, not a full ATC hierarchy; no missing parents are inferred.',
    '- Yemen source PDFs are checksum/page inventoried, but their content was not extracted because the current machine lacks a PDF text/OCR tool. They must remain source documents pending extraction.',
    '- Database import was intentionally not run. The configured Supabase endpoint was not established as a dedicated development database.',
    '- Imported material and calculator definitions remain IMPORTED/PENDING_REVIEW until qualified clinical reviewers approve them.',
    '',
  );
  return lines.join('\n');
}

async function main() {
  if (process.argv.includes('--apply')) {
    throw new Error('Database writes are disabled in this parser. Configure and review a dedicated development importer before applying any dataset.');
  }
  const files = await walkFiles(dataRoot);
  if (!files.length) throw new Error(`No files found in ${dataRoot}`);
  const sources = await discoverSources(files);
  if (sources.labels.length !== 14) throw new Error(`Expected 14 FDA labeling ZIP parts, found ${sources.labels.length}`);
  if (sources.ddinter.length !== 8) throw new Error(`Expected 8 DDInter CSV groups, found ${sources.ddinter.length}`);
  const report = {
    schemaVersion: 1,
    generatedAt: nowIso(),
    inputDirectory: dataRoot,
    inventory: {
      fileCount: files.length,
      zipFileCount: files.filter((file) => file.toLowerCase().endsWith('.zip')).length,
      zipArchivesValidated: 0,
      allFiles: [],
    },
    sources: {},
    summary: { parsedSourceRecords: 0, yemenPdfExtraction: 'not checked' },
  };

  console.log('Processing RxNorm Current Prescribable Content…');
  report.sources.rxnorm = await processRxNorm(sources.rxnorm);
  report.sources.rxnorm.files = [{ file: cleanFile(sources.rxnorm), sizeBytes: (await stat(sources.rxnorm)).size }];
  if (!report.sources.rxnorm.checksumMatchesOfficialMd5) throw new Error('RxNorm file MD5 does not match the official NLM checksum');

  console.log('Processing openFDA Drugs@FDA…');
  report.sources.drugsfda = await processOpenFda(sources.drugsfda, 'drugsfda');
  report.sources.drugsfda.files = [{ file: cleanFile(sources.drugsfda), sizeBytes: (await stat(sources.drugsfda)).size }];
  console.log('Processing openFDA NDC…');
  report.sources.ndc = await processOpenFda(sources.ndc, 'ndc');
  report.sources.ndc.files = [{ file: cleanFile(sources.ndc), sizeBytes: (await stat(sources.ndc)).size }];

  console.log(`Processing ${sources.labels.length} FDA drug-label parts…`);
  const labelParts = [];
  let labelRecords = 0;
  let labelMissingId = 0;
  let labelDuplicateIds = 0;
  const labelSections = {};
  for (const file of sources.labels) {
    const part = await processOpenFda(file, 'labels');
    labelParts.push({ file: cleanFile(file), sizeBytes: (await stat(file)).size, checksum: part.checksum, records: part.records.records, missingExternalId: part.records.missingExternalId, duplicateLabelIdentifiers: part.records.duplicateLabelIdentifiers, sectionOccurrences: part.records.sectionOccurrences, archive: part.archive });
    labelRecords += part.records.records;
    labelMissingId += part.records.missingExternalId;
    labelDuplicateIds += part.records.duplicateLabelIdentifiers.setIds + part.records.duplicateLabelIdentifiers.rowIds;
    for (const [section, count] of Object.entries(part.records.sectionOccurrences)) labelSections[section] = (labelSections[section] ?? 0) + count;
    console.log(`  ${path.basename(file)}: ${part.records.records.toLocaleString('en-US')} records`);
  }
  report.sources.labels = {
    version: 'Downloaded openFDA drug labeling snapshot; 14 source partitions',
    license: report.sources.ndc.license,
    files: labelParts,
    records: { records: labelRecords, missingSetId: labelMissingId, duplicateIdentifiersWithinParts: labelDuplicateIds, sectionOccurrences: labelSections },
  };

  console.log('Matching DDInter names against exact RxNorm ingredient names…');
  report.sources.ddinter = await processDdinter(sources.ddinter, report.sources.rxnorm._ingredientNameKeys);
  report.sources.ddinter.files = Object.keys(report.sources.ddinter.records.files).map((file) => ({ file }));
  for (const file of sources.ddinter) report.sources.ddinter.records.files[path.basename(file)].checksum = await hashes(file);

  console.log('Processing WHO ATC/DDD 2026 update workbook…');
  report.sources.whoAtc2026 = await processAtcWorkbook(sources.atcWorkbook);
  report.sources.whoAtc2026.files = [{ file: cleanFile(sources.atcWorkbook), sizeBytes: (await stat(sources.atcWorkbook)).size }];
  report.sources.whoAtc2026Guidelines = await analyzePdf(sources.atcGuidelines, 'WHO ATC/DDD Guidelines', '2026 guideline PDF', 'WHO attribution and document-specific reuse terms require verification.', undefined);

  console.log('Cataloging Yemen reference documents and extracting text where tools are available…');
  report.sources.yemenNEML2019 = await analyzePdf(sources.yemen2019, 'WHO Yemen National Essential Medicines List', '2019 document supplied; verify against later WHO/Yemen releases before clinical use.', 'WHO attribution and document-specific reuse terms require verification.', 'YE');
  report.sources.yemenGuidelines2024 = await analyzePdf(sources.yemen2024, 'Yemen Treatment Guidelines', '3rd edition, 2024 (from filename)', 'Publisher-specific reuse terms require verification.', 'YE');
  report.sources.yemenNEML2023 = await analyzePdf(sources.yemen2023, 'Yemen Essential Medicines List', '2023 (from filename; inspect title page before data use)', 'Publisher-specific reuse terms require verification.', 'YE');
  report.sources.yemenPolicy = await analyzePdf(sources.yemenPolicy, 'Yemen pharmaceutical policy', 'Edition/year to be read from document', 'Publisher-specific reuse terms require verification.', 'YE');
  const yemenPdfSources = ['yemenNEML2019', 'yemenGuidelines2024', 'yemenNEML2023', 'yemenPolicy'];
  report.summary.yemenPdfExtraction = yemenPdfSources.every((key) => report.sources[key].textExtraction.status === 'EXTRACTED') ? 'extracted' : 'not extracted (pdftotext/OCR tool unavailable)';

  report.summary.parsedSourceRecords =
    report.sources.rxnorm.records.rrf.RXNCONSO.lines +
    report.sources.rxnorm.records.rrf.RXNREL.lines +
    report.sources.rxnorm.records.rrf.RXNSAT.lines +
    report.sources.drugsfda.records.records + report.sources.ndc.records.records +
    report.sources.labels.records.records + report.sources.ddinter.records.totalRows +
    report.sources.whoAtc2026.records.totalDataRows;
  for (const [id, source] of Object.entries(report.sources)) delete source._ingredientNameKeys;

  for (const file of files) {
    const fileStat = await stat(file);
    report.inventory.allFiles.push({ file: cleanFile(file), sizeBytes: fileStat.size, checksum: await hashes(file) });
    if (file.toLowerCase().endsWith('.zip')) report.inventory.zipArchivesValidated += 1;
  }
  await mkdir(reportDir, { recursive: true });
  const jsonPath = path.join(reportDir, 'source-processing-report.json');
  const markdownPath = path.join(reportDir, 'source-processing-report.md');
  await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  await writeFile(markdownPath, markdownReport(report), 'utf8');
  console.log(`Report: ${path.relative(repoRoot, markdownPath)}`);
  console.log(`JSON: ${path.relative(repoRoot, jsonPath)}`);
  console.log(`Parsed source rows: ${report.summary.parsedSourceRecords.toLocaleString('en-US')}`);
  console.log(`Yemen PDF text extraction: ${report.summary.yemenPdfExtraction}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
