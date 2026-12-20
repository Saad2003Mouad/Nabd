import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { PrismaClient } from '@prisma/client';

import {
  nameMatchKey,
  parseRrf,
  parseCsv,
  parseJsonArrayField,
  parseXlsxWorksheet,
  parseXlsxSharedStrings,
  xmlDecode,
} from '../parsers.mjs';
import { listZipEntries, readZipEntry } from '../archive.mjs';
import {
  assertImportReviewStatus,
  deterministicId,
  normalizeRoute,
  parseStrength,
} from '../pipeline.mjs';
import { NameResolver } from '../entity-resolvers.mjs';
import { parseRxNormArchive, parseConstituentStrengthFallback } from '../import-rxnorm.mjs';
import {
  canonicalDdinterPair,
  assertDdinterRestrictedLicense,
  DDINTER_LEVEL_DICTIONARY,
  DDINTER_PAIR_INDEX_SCHEMA,
  ddinterLevelCode,
  ddinterNumericId,
  formatDdinterId,
} from '../import-ddinter.mjs';
import { assertWhoAtcRestrictedLicense, atcLevel, normalizeAtcCode, readAtcWorkbook } from '../import-who-atc.mjs';
import {
  compactLabelMetadata,
  decodeCompactUuid,
  encodeCompactUuid,
  extractLabelSections,
  LABEL_INDEX_SCHEMA,
  LABEL_TEXT_SAMPLE_EVERY_NTH,
  LABEL_TEXT_SAMPLE_MAX_PER_PART,
  SELECTED_LABEL_SECTIONS,
} from '../import-labels.mjs';
import {
  buildOpenFdaContext,
  ensureOpenFdaBrand,
  ensureOpenFdaDosageForm,
  ensureOpenFdaIngredient,
  ensureOpenFdaManufacturer,
  openFdaStrength,
} from '../openfda-context.mjs';
import { emptyOpenFdaChunk, parseOpenFdaZip, writeOpenFdaChunk } from '../openfda-common.mjs';
import { extractPdfPages, normalizePdfPageText, PDF_EXTRACTOR } from '../import-pdfs.mjs';
import { failBatch, finishBatch, getOrCreateBatch } from '../pipeline.mjs';
import { SOURCE_DEFINITIONS } from '../source-definitions.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');

// ---------------------------------------------------------------------------
// Tiny fixture builders (no external dependencies)
// ---------------------------------------------------------------------------

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name.replaceAll('\\', '/'), 'utf8');
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data), 'utf8');
    const method = entry.deflate ? 8 : 0;
    const stored = method === 8 ? deflateRawSync(data) : data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, stored);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(stored.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + stored.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

function rrf(fields) {
  return `${fields.join('|')}|\n`;
}

function consoFields(cui, tty, name) {
  const fields = Array(16).fill('');
  fields[0] = cui;
  fields[1] = 'ENG';
  fields[11] = 'RXNORM';
  fields[12] = tty;
  fields[14] = name;
  return fields;
}

function relFields(a, b, rela) {
  const fields = Array(11).fill('');
  fields[0] = a;
  fields[4] = b;
  fields[7] = rela;
  fields[10] = 'RXNORM';
  return fields;
}

function satFields(cui, atn, value) {
  const fields = Array(11).fill('');
  fields[0] = cui;
  fields[8] = atn;
  fields[9] = 'RXNORM';
  fields[10] = value;
  return fields;
}

function buildMinimalPdf(text) {
  const content = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, index) => {
    offsets[index + 1] = Buffer.byteLength(pdf);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function buildXlsxWorkbook() {
  const sharedStrings = [
    'New ATC code', 'Substance name', 'Note',
    'A01AA01', 'Fixture substance', 'fixture note',
    'ATC code', 'New ATC level name',
    'B01AB01', 'Renamed fixture level',
  ];
  const sharedXml = `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${sharedStrings.map((value) => `<si><t>${value}</t></si>`).join('')}</sst>`;
  const sheet1 = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
    <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row>
  </sheetData></worksheet>`;
  const sheet2 = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
    <row r="1"><c r="A1" t="s"><v>6</v></c><c r="B1" t="s"><v>7</v></c></row>
    <row r="2"><c r="A2" t="s"><v>8</v></c><c r="B2" t="s"><v>9</v></c></row>
  </sheetData></worksheet>`;
  const workbookXml = `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="New codes" sheetId="1" r:id="rId1"/><sheet name="Alterations" sheetId="2" r:id="rId2"/></sheets></workbook>`;
  const relsXml = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>`;
  return buildZip([
    { name: 'xl/workbook.xml', data: workbookXml, deflate: true },
    { name: 'xl/_rels/workbook.xml.rels', data: relsXml, deflate: true },
    { name: 'xl/sharedStrings.xml', data: sharedXml, deflate: true },
    { name: 'xl/worksheets/sheet1.xml', data: sheet1, deflate: true },
    { name: 'xl/worksheets/sheet2.xml', data: sheet2, deflate: true },
  ]);
}

// ---------------------------------------------------------------------------
// Parser and normalization tests
// ---------------------------------------------------------------------------

test('parser fixtures: RRF, CSV, JSON array, and XLSX helpers', async () => {
  const rrfLines = [
    consoFields('100', 'IN', 'aspirin'),
    'malformed line without trailing pipe',
    consoFields('200', 'SCDC', 'aspirin 81 MG'),
  ].map((item) => (Array.isArray(item) ? rrf(item) : `${item}\n`)).join('');
  const seen = [];
  const rrfResult = await parseRrf(Readable.from([rrfLines]), async (fields) => seen.push(fields[0]));
  assert.equal(rrfResult.lines, 3);
  assert.equal(rrfResult.malformed, 1);
  assert.deepEqual(seen, ['100', '200']);

  const csv = '\ufeffa,b,c\n"quoted, value","say ""hi""",plain\n';
  const rows = [];
  for await (const row of parseCsv(Readable.from([csv.slice(0, 9), csv.slice(9)]))) rows.push(row);
  assert.deepEqual(rows[0], ['a', 'b', 'c']);
  assert.deepEqual(rows[1], ['quoted, value', 'say "hi"', 'plain']);

  const json = '{"meta":{"note":"x"},"results":[{"a":1,"nested":{"b":"}"}},{"a":2}]}';
  const records = [];
  const jsonResult = await parseJsonArrayField(Readable.from([json]), 'results', async (record, index) => records.push({ index, record }));
  assert.equal(jsonResult.records, 2);
  assert.deepEqual(records.map((item) => item.index), [1, 2]);
  assert.equal(records[0].record.nested.b, '}');

  assert.equal(xmlDecode('&lt;A&amp;B&gt; &#x41;'), '<A&B> A');
  const shared = ['Header', 'Value'];
  const sheetXml = '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Inline</t></is></c><c r="B2"><v>42</v></c></row><row r="3"><c r="B3"><v>7</v></c><c r="D3"><v>9</v></c></row></sheetData></worksheet>';
  const parsedRows = parseXlsxWorksheet(sheetXml, shared);
  assert.equal(parsedRows[0][0], 'Header');
  assert.equal(parsedRows[1][0], 'Inline');
  assert.equal(parsedRows[1][1], '42');
  assert.deepEqual(parsedRows[2], ['', '7', '', '9']);
  assert.equal(Object.prototype.hasOwnProperty.call(parsedRows[2], 2), true);
  assert.equal(parseXlsxSharedStrings('<sst><si><t>A</t></si><si><t>B</t></si></sst>').join(','), 'A,B');
});

test('archive fixture: ZIP listing and CRC-verified reading', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nabd-clinical-zip-'));
  try {
    const zipPath = path.join(tmp, 'fixture.zip');
    await writeFile(zipPath, buildZip([
      { name: 'a.txt', data: 'stored-content' },
      { name: 'dir/b.txt', data: 'deflated-content'.repeat(20), deflate: true },
    ]));
    const entries = await listZipEntries(zipPath);
    assert.equal(entries.length, 2);
    assert.equal((await readZipEntry(zipPath, entries[0])).toString('utf8'), 'stored-content');
    assert.equal((await readZipEntry(zipPath, entries[1])).toString('utf8'), 'deflated-content'.repeat(20));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('name normalization, IDs, units, routes, and strength parsing', () => {
  assert.equal(nameMatchKey('  Aspirin (81-mg)   Tablet '), 'aspirin 81 mg tablet');
  assert.equal(deterministicId('item', 'same-input'), deterministicId('item', 'same-input'));
  assert.notEqual(deterministicId('item', 'same-input'), deterministicId('other', 'same-input'));

  assert.deepEqual(
    { value: parseStrength('500 MG')?.strengthValue, unit: parseStrength('500 MG')?.strengthUnitCode },
    { value: 500, unit: 'MG' },
  );
  const concentrated = parseStrength('10 mg/mL');
  assert.equal(concentrated.strengthValue, 10);
  assert.equal(concentrated.strengthUnitCode, 'MG');
  assert.equal(concentrated.basisValue, 1);
  assert.equal(concentrated.basisUnitCode, 'ML');
  assert.equal(parseStrength(''), null);
  assert.equal(parseStrength('many tablets'), null);

  assert.equal(normalizeRoute('ORAL-21'), 'ORAL');
  assert.equal(normalizeRoute('INJECTION, ORAL'), 'INJECTION');
  assert.equal(normalizeRoute('UNKNOWN-ROUTE'), null);
});

test('NameResolver deduplicates normalized names without overwriting existing IDs', () => {
  const resolver = new NameResolver([]);
  const first = resolver.resolve('Aspirin 81 MG', 'id-1');
  assert.equal(first.created, true);
  const duplicate = resolver.resolve(' aspirin (81 mg) ', 'id-2');
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.id, 'id-1');
  const collision = resolver.resolve('aspirin 81 mg', 'id-3');
  assert.equal(collision.id, 'id-1');
});

// ---------------------------------------------------------------------------
// Source-specific parser/extractor tests
// ---------------------------------------------------------------------------

test('RxNorm fixture: ingredient relation, constituent strength, and brand linking', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nabd-clinical-rxnorm-'));
  try {
    const zipPath = path.join(tmp, 'rxnorm-fixture.zip');
    const conso = [
      consoFields('100', 'IN', 'aspirin'),
      consoFields('200', 'SCDC', 'aspirin 81 MG'),
      consoFields('300', 'SCD', 'aspirin 81 MG Oral Tablet'),
      consoFields('400', 'DF', 'Oral Tablet'),
      consoFields('500', 'BN', 'FixtureBrand'),
      consoFields('600', 'SBD', 'aspirin 81 MG Oral Tablet [FixtureBrand]'),
      consoFields('700', 'IN', 'unlinked ingredient'),
      consoFields('800', 'SBDG', 'aspirin 81 MG Oral Tablet [FixtureGroupBrand]'),
    ].map(rrf).join('');
    const rel = [
      relFields('300', '200', 'constitutes'),
      relFields('200', '100', 'has_ingredient'),
      relFields('300', '400', 'dose_form_of'),
      relFields('600', '500', 'ingredient_of'),
      relFields('800', '300', 'has_tradename'),
    ].map(rrf).join('');
    const sat = [
      satFields('200', 'RXN_STRENGTH', '81 MG'),
    ].map(rrf).join('');
    await writeFile(zipPath, buildZip([
      { name: 'rxn/RXNCONSO.RRF', data: conso, deflate: true },
      { name: 'rxn/RXNREL.RRF', data: rel, deflate: true },
      { name: 'rxn/RXNSAT.RRF', data: sat, deflate: true },
    ]));

    const parsed = await parseRxNormArchive(zipPath);
    assert.equal(parsed.stats.parsed.RXNCONSO, 8);
    assert.equal(parsed.stats.parsed.RXNREL, 5);
    assert.equal(parsed.stats.parsed.RXNSAT, 1);
    assert.equal(parsed.productDoseForm.get('300'), '400');
    assert.equal(parsed.productBrand.get('600'), '500');
    const ingredientRecords = parsed.productIngredientMap.get('300');
    assert.equal(ingredientRecords?.get('100')?.rawStrength, '81 MG');
    const groupedIngredientRecords = parsed.productIngredientMap.get('800');
    assert.equal(groupedIngredientRecords?.get('100')?.rawStrength, '81 MG');
    assert.equal(parsed.stats.productsUsingProductTradenameFallback, 1);
    assert.equal(parsed.stats.strengthParsed, 2);
    assert.equal(parseConstituentStrengthFallback('aspirin 81 MG'), '81 MG');
    assert.equal(parseConstituentStrengthFallback('no strength here'), null);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('openFDA Drug/NDC/Label helpers: strength, context dedupe, label sections, chunk writes', async () => {
  const now = new Date();
  const units = new Map([['MG', 'unit_mg'], ['ML', 'unit_ml'], ['UNIT', 'unit_unit']]);
  const routes = new Map([['ORAL', 'route_oral']]);
  const ctx = buildOpenFdaContext({
    units,
    routes,
    ingredients: new NameResolver([]),
    brands: new NameResolver([]),
    manufacturers: new NameResolver([]),
    forms: new NameResolver([]),
  });
  const chunk = emptyOpenFdaChunk();
  const ingredientId = ensureOpenFdaIngredient(ctx, chunk, now, 'Fixture Ingredient');
  const duplicateIngredientId = ensureOpenFdaIngredient(ctx, chunk, now, 'fixture ingredient');
  assert.equal(ingredientId, duplicateIngredientId);
  assert.equal(chunk.ingredients.length, 1);
  assert.ok(ensureOpenFdaBrand(ctx, chunk, now, 'Fixture Brand'));
  assert.ok(ensureOpenFdaManufacturer(ctx, chunk, now, 'Fixture Manufacturer'));
  assert.ok(ensureOpenFdaDosageForm(ctx, chunk, now, 'Oral Tablet'));
  assert.equal(chunk.brands.length, 1);
  assert.equal(chunk.manufacturers.length, 1);
  assert.equal(chunk.dosageForms.length, 1);

  const counters = { strengthParsed: 0, strengthUnparsed: 0, strengthMissing: 0, strengthOutOfRange: 0 };
  const valid = openFdaStrength(ctx, '500 MG', counters);
  assert.equal(valid.strengthValue, 500);
  assert.equal(valid.strengthUnitId, 'unit_mg');
  const huge = openFdaStrength(ctx, '1000000000 UNIT', counters);
  assert.equal(huge.strengthValue, null);
  const missing = openFdaStrength(ctx, '', counters);
  assert.equal(missing.strengthUnitId, null);
  assert.deepEqual(counters, { strengthParsed: 1, strengthUnparsed: 0, strengthMissing: 1, strengthOutOfRange: 1 });

  const sections = extractLabelSections({
    boxed_warning: 'Boxed text',
    indications_and_usage: ['First', 'Second'],
    unknown_section: 'ignored',
    pregnancy: '',
  });
  assert.deepEqual(sections.map((section) => section.sectionCode), ['boxed_warning', 'indications_and_usage']);
  assert.equal(sections[1].content, 'First\n\nSecond');
  assert.equal(extractLabelSections({}).length, 0);
  assert.equal(LABEL_TEXT_SAMPLE_EVERY_NTH, 200);
  assert.equal(LABEL_TEXT_SAMPLE_MAX_PER_PART, 10);
  assert.ok(SELECTED_LABEL_SECTIONS.some(([code]) => code === 'drug_interactions'));
  const labelRowId = '214c4f0f-160a-4785-96fe-af5e9a0960a1';
  const labelSetId = 'a582d57f-d191-4ca5-b105-585b2d8a0e3e';
  const compactId = encodeCompactUuid(labelRowId);
  assert.equal(compactId.length, 23);
  assert.equal(decodeCompactUuid(compactId), labelRowId);
  assert.equal(encodeCompactUuid('non-uuid-id'), 'non-uuid-id');
  assert.equal(decodeCompactUuid('non-uuid-id'), 'non-uuid-id');
  assert.deepEqual(
    compactLabelMetadata({ id: labelRowId, set_id: labelSetId, effective_time: '20261203', version: '16' }),
    [compactId, encodeCompactUuid(labelSetId), '20261203', '16'],
  );
  assert.equal(LABEL_INDEX_SCHEMA.format, 'dense-array-v2');

  const calls = [];
  const tx = new Proxy({}, {
    get(_target, table) {
      return {
        createMany: async ({ data }) => {
          calls.push({ table, rows: data.length });
          return { count: data.length };
        },
      };
    },
  });
  const one = emptyOpenFdaChunk();
  one.recordsRead = 1;
  one.ingredients.push({ id: ingredientId });
  one.products.push({ id: 'p1' });
  const two = emptyOpenFdaChunk();
  two.recordsRead = 1;
  two.products.push({ id: 'p2' });
  const written = await writeOpenFdaChunk(tx, [one, two]);
  assert.equal(written.recordsRead, 2);
  assert.equal(written.recordsCreated, 3);
  assert.equal(written.recordsSkipped, 0);
  assert.deepEqual(calls, [{ table: 'activeIngredient', rows: 1 }, { table: 'drugProduct', rows: 2 }]);
});

test('streaming JSON array parser handles arbitrary chunk splits, escapes, and unicode', async () => {
  const records = [
    { id: 'a', text: 'brace } { quote " backslash \\\\ end', nested: { x: [1, { y: 'z' }] } },
    { id: 'b', text: 'escaped quote \\" and trailing backslash \\\\', unicode: 'مرحبا ☃' },
    { id: 'c', text: '', nested: { deep: '}\\{\\"' } },
  ];
  const payload = JSON.stringify({ meta: { n: 3 }, results: records });
  for (const size of [1, 2, 3, 7, 64]) {
    const bytes = Buffer.from(payload, 'utf8');
    const chunks = [];
    for (let offset = 0; offset < bytes.length; offset += size) chunks.push(bytes.subarray(offset, offset + size));
    const seen = [];
    const result = await parseJsonArrayField(Readable.from(chunks), 'results', async (record) => { seen.push(record); });
    assert.deepEqual(seen, records, `chunk split size ${size}`);
    assert.equal(result.records, records.length);
    assert.equal(result.malformed, 0);
  }
});

test('openFDA ZIP parsing rejects cleanly when a consumer fails mid-stream', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nabd-clinical-openfda-'));
  try {
    const zipPath = path.join(tmp, 'openfda-fixture.json.zip');
    await writeFile(zipPath, buildZip([
      { name: 'fixture.json', data: '{"meta":{"disclaimer":"fixture"},"results":[{"id":"1"},{"id":"2"},{"id":"3"}]}', deflate: true },
    ]));
    const seen = [];
    await assert.rejects(
      () => parseOpenFdaZip(zipPath, async (record, index) => {
        seen.push({ record, index });
        if (index === 2) throw new Error('consumer failed');
      }),
      /consumer failed/,
    );
    assert.deepEqual(seen.map((item) => item.index), [1, 2]);
    assert.equal(seen[0].record.id, '1');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('DDInter: license gate, unordered pair dedupe, and no promotion to DrugInteraction', async () => {
  assert.equal(assertDdinterRestrictedLicense(SOURCE_DEFINITIONS.ddinter.license), true);
  assert.throws(() => assertDdinterRestrictedLicense({ useType: 'COMMERCIAL', commercialUse: 'ALLOWED', shareAlike: false }));
  const forward = canonicalDdinterPair('D001', 'Drug A', 'D002', 'Drug B');
  const reverse = canonicalDdinterPair('D002', 'Drug B', 'D001', 'Drug A');
  assert.equal(forward.key, reverse.key);
  assert.equal(forward.externalId, reverse.externalId);
  assert.equal(forward.externalId, 'D001__D002');
  assert.equal(forward.a.name, 'Drug A');

  assert.equal(ddinterNumericId('DDInter1263'), 1263);
  assert.equal(formatDdinterId(1263), 'DDInter1263');
  assert.throws(() => ddinterNumericId('D001'));
  assert.equal(DDINTER_LEVEL_DICTIONARY.length, 4);
  assert.equal(ddinterLevelCode('Moderate'), 2);
  assert.equal(DDINTER_PAIR_INDEX_SCHEMA.format, 'compact-numeric-array-v2');
  assert.equal(DDINTER_PAIR_INDEX_SCHEMA.fields.length, 5);

  const ddinterSource = await readFile(path.join(repoRoot, 'scripts/clinical-knowledge/import-ddinter.mjs'), 'utf8');
  assert.doesNotMatch(ddinterSource, /drugInteraction\.(create|createMany|upsert|update)/);
  assert.doesNotMatch(ddinterSource, /clinicalImportStagedRecord\.(create|createMany|upsert|update)/);
  assert.doesNotMatch(ddinterSource, /LocalMarketProduct|LocalProductPrice/);
  assert.match(ddinterSource, /promotionToDrugInteraction:\s*false/);
  assert.match(ddinterSource, /stagedAsRows:\s*0/);
  assert.equal(SOURCE_DEFINITIONS.ddinter.license.license, undefined); // license is nested under key/license
  assert.equal(SOURCE_DEFINITIONS.ddinter.license.commercialUse, 'PROHIBITED');
  assert.equal(SOURCE_DEFINITIONS.ddinter.license.shareAlike, true);
});

test('WHO ATC: update-only levels, license gate, and workbook worksheet parsing', async () => {
  assert.equal(normalizeAtcCode('\u200b a01aa01 '), 'A01AA01');
  assert.equal(atcLevel('A'), 1);
  assert.equal(atcLevel('A01'), 2);
  assert.equal(atcLevel('A01A'), 3);
  assert.equal(atcLevel('A01AA'), 4);
  assert.equal(atcLevel('A01AA01'), 5);
  assert.equal(atcLevel('not-a-code'), null);
  assert.equal(assertWhoAtcRestrictedLicense(SOURCE_DEFINITIONS['who-atc'].license), true);
  assert.throws(() => assertWhoAtcRestrictedLicense({ useType: 'COMMERCIAL', commercialUse: 'ALLOWED' }));
  assert.equal(SOURCE_DEFINITIONS['who-atc'].license.commercialUse, 'PROHIBITED');

  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nabd-clinical-xlsx-'));
  try {
    const workbookPath = path.join(tmp, 'workbook.xlsx');
    await writeFile(workbookPath, buildXlsxWorkbook());
    const workbook = await readAtcWorkbook(workbookPath);
    assert.equal(workbook.sheetCount, 2);
    assert.deepEqual(workbook.sheets[0].header, ['New ATC code', 'Substance name', 'Note']);
    assert.equal(workbook.sheets[0].rows.length, 1);
    assert.equal(workbook.sheets[0].rows[0].values[0], 'A01AA01');
    assert.equal(workbook.sheets[1].rows[0].values[0], 'B01AB01');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }

  const whoSource = await readFile(path.join(repoRoot, 'scripts/clinical-knowledge/import-who-atc.mjs'), 'utf8');
  assert.match(whoSource, /parentId:\s*null/);
  assert.doesNotMatch(whoSource, /parentId:\s*(?!null\b)\S/);
});

test('PDF extraction fixture: page text normalization, empty pages, and metadata extractor', async () => {
  assert.equal(normalizePdfPageText([{ str: 'Hello', hasEOL: false }, { str: 'PDF', hasEOL: false }]), 'Hello PDF');
  assert.equal(normalizePdfPageText([{ str: 'Line one', hasEOL: true }, { str: 'Line two', hasEOL: false }]), 'Line one\nLine two');
  assert.equal(normalizePdfPageText([]), '');
  assert.equal(PDF_EXTRACTOR.name, 'pdfjs-dist');

  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nabd-clinical-pdf-'));
  try {
    const pdfPath = path.join(tmp, 'minimal.pdf');
    await writeFile(pdfPath, buildMinimalPdf('Hello PDF'));
    const extraction = await extractPdfPages(pdfPath);
    assert.equal(extraction.numPages, 1);
    assert.equal(extraction.pages.length, 1);
    assert.match(extraction.pages[0].text, /Hello PDF/);
    assert.equal(extraction.pages[0].nonEmpty, true);
    assert.equal(extraction.pages[0].extractionError, null);

    const emptyPdfPath = path.join(tmp, 'empty-page.pdf');
    await writeFile(emptyPdfPath, buildMinimalPdf(''));
    const emptyExtraction = await extractPdfPages(emptyPdfPath);
    assert.equal(emptyExtraction.numPages, 1);
    assert.equal(emptyExtraction.pages[0].text, '');
    assert.equal(emptyExtraction.pages[0].nonEmpty, false);
    assert.equal(emptyExtraction.pages[0].characterCount, 0);
    assert.equal(emptyExtraction.pages[0].extractionError, null);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('NDC importer excludes commercial packaging management and cancelled market tables', async () => {
  const source = await readFile(path.join(repoRoot, 'scripts/clinical-knowledge/import-ndc.mjs'), 'utf8');
  assert.match(source, /packagingEntriesParsedNotStored \+= packaging\.length/);
  assert.match(source, /packageDescription:\s*null/);
  assert.doesNotMatch(source, /LocalMarketProduct|LocalProductPrice|localMarketProduct\.|localProductPrice\./);
  assert.doesNotMatch(source, /packaging\.(create|createMany|upsert)/);
});

// ---------------------------------------------------------------------------
// Idempotency, resume/retry, failure recording, and no auto-approval
// ---------------------------------------------------------------------------

test('import batch lifecycle: completed rerun is idempotent, resume/retry required, failures recorded', async () => {
  const makePrisma = (existing) => {
    const state = { existing, updates: [], creates: [] };
    const prisma = {
      state,
      clinicalImportBatch: {
        findUnique: async () => (state.existing ? { ...state.existing } : null),
        create: async ({ data }) => {
          state.creates.push(data);
          state.existing = { ...data };
          return state.existing;
        },
        update: async ({ data }) => {
          state.updates.push(data);
          state.existing = { ...state.existing, ...data };
          return state.existing;
        },
      },
    };
    return prisma;
  };
  const input = {
    sourceKey: 'fixture_source',
    sourceVersionId: 'ver_1',
    inputChecksum: 'checksum_abc',
    options: { source: 'fixture' },
  };

  const freshPrisma = makePrisma(null);
  const created = await getOrCreateBatch(freshPrisma, input);
  assert.equal(created.existing, false);
  assert.equal(created.completed, false);
  assert.equal(created.batch.status, 'RUNNING');
  assert.equal(freshPrisma.state.creates.length, 1);
  assert.equal(freshPrisma.state.creates[0].id, deterministicId('batch', 'fixture_source:checksum_abc:nabd-clinical-importer-1.1.0'));

  const completedPrisma = makePrisma({ ...created.batch, status: 'COMPLETED' });
  const rerun = await getOrCreateBatch(completedPrisma, input);
  assert.equal(rerun.completed, true);
  assert.equal(completedPrisma.state.updates.length, 0);

  const completedRetryPrisma = makePrisma({
    ...created.batch,
    status: 'COMPLETED',
    summary: { ...created.batch.summary, checkpoints: { main: 500 } },
  });
  const retriedCompleted = await getOrCreateBatch(completedRetryPrisma, { ...input, retry: true });
  assert.equal(retriedCompleted.completed, false);
  assert.equal(retriedCompleted.batch.id, created.batch.id);
  assert.equal(retriedCompleted.batch.status, 'RUNNING');
  assert.deepEqual(retriedCompleted.batch.summary.checkpoints, {});
  assert.equal(retriedCompleted.batch.summary.retryCount, 1);
  assert.equal(retriedCompleted.batch.recordsRead, 0);
  assert.equal(retriedCompleted.batch.recordsCreated, 0);

  const completedWithErrorsPrisma = makePrisma({
    ...created.batch,
    status: 'COMPLETED_WITH_ERRORS',
    summary: { ...created.batch.summary, checkpoints: { main: 500 }, donePartitions: { p1: true }, partitions: { p1: { done: true } } },
  });
  await assert.rejects(
    () => getOrCreateBatch(completedWithErrorsPrisma, input),
    /completed with errors/,
  );
  assert.equal(completedWithErrorsPrisma.state.updates.length, 0);
  const retriedWithErrors = await getOrCreateBatch(completedWithErrorsPrisma, { ...input, retry: true });
  assert.equal(retriedWithErrors.completed, false);
  assert.equal(retriedWithErrors.existing, true);
  assert.equal(retriedWithErrors.batch.id, created.batch.id);
  assert.equal(retriedWithErrors.batch.idempotencyKey, created.batch.idempotencyKey);
  assert.equal(retriedWithErrors.batch.status, 'RUNNING');
  assert.deepEqual(retriedWithErrors.batch.summary.checkpoints, {});
  assert.deepEqual(retriedWithErrors.batch.summary.donePartitions, {});
  assert.deepEqual(retriedWithErrors.batch.summary.partitions, {});
  assert.equal(retriedWithErrors.batch.summary.retryCount, 1);
  assert.ok(retriedWithErrors.batch.summary.retriedAt);

  const resumeWithErrorsPrisma = makePrisma({
    ...created.batch,
    status: 'COMPLETED_WITH_ERRORS',
    summary: { ...created.batch.summary, checkpoints: { main: 500 }, donePartitions: { p1: true }, partitions: { p1: { done: true } } },
  });
  const resumedWithErrors = await getOrCreateBatch(resumeWithErrorsPrisma, { ...input, resume: true });
  assert.equal(resumedWithErrors.batch.status, 'RUNNING');
  assert.deepEqual(resumedWithErrors.batch.summary.checkpoints, { main: 500 });
  assert.deepEqual(resumedWithErrors.batch.summary.donePartitions, { p1: true });
  assert.ok(resumedWithErrors.batch.summary.resumedAt);

  const failedPrisma = makePrisma({ ...created.batch, status: 'FAILED' });
  await assert.rejects(() => getOrCreateBatch(failedPrisma, input), /--resume or --retry/);
  const retried = await getOrCreateBatch(failedPrisma, { ...input, retry: true });
  assert.equal(retried.completed, false);
  assert.equal(retried.batch.status, 'RUNNING');
  assert.equal(retried.existing, true);

  const failure = await failBatch(failedPrisma, retried.batch, new Error('fixture failure'));
  assert.equal(failure.status, 'FAILED');
  assert.match(failure.summary.failure.message, /fixture failure/);
  const resumedAfterFailure = await getOrCreateBatch(failedPrisma, { ...input, resume: true });
  assert.equal(resumedAfterFailure.batch.status, 'RUNNING');
  assert.equal(resumedAfterFailure.batch.summary.failure, null);
  assert.equal(resumedAfterFailure.batch.summary.failureHistory.length, 1);
  assert.match(resumedAfterFailure.batch.summary.failureHistory[0].message, /fixture failure/);

  const finished = await finishBatch(failedPrisma, retried.batch, {
    status: 'COMPLETED_WITH_ERRORS',
    summaryPatch: { stats: { parsed: 2 }, notes: ['fixture warning retained'] },
  });
  assert.equal(finished.status, 'COMPLETED_WITH_ERRORS');
  assert.equal(finished.summary.stats.parsed, 2);
});

test('no auto-approval and review-status boundary', async () => {
  assert.equal(assertImportReviewStatus('IMPORTED'), 'IMPORTED');
  assert.equal(assertImportReviewStatus('PENDING_REVIEW'), 'PENDING_REVIEW');
  assert.throws(() => assertImportReviewStatus('APPROVED'), /IMPORTED or PENDING_REVIEW/);
  assert.throws(() => assertImportReviewStatus('REJECTED'), /IMPORTED or PENDING_REVIEW/);

  const importerFiles = [
    'import-rxnorm.mjs', 'import-drugsfda.mjs', 'import-ndc.mjs', 'import-labels.mjs',
    'import-ddinter.mjs', 'import-who-atc.mjs', 'import-pdfs.mjs', 'cli.mjs', 'pipeline.mjs',
  ];
  for (const file of importerFiles) {
    const source = await readFile(path.join(repoRoot, 'scripts/clinical-knowledge', file), 'utf8');
    assert.doesNotMatch(source, /reviewStatus:\s*['"]APPROVED['"]/, `${file} must not write APPROVED rows`);
    assert.doesNotMatch(source, /LocalMarketProduct|LocalProductPrice/, `${file} must not use cancelled commercial models`);
  }
});

test('source license definitions preserve restricted/unknown usage', () => {
  assert.equal(SOURCE_DEFINITIONS.rxnorm.license.commercialUse, 'ALLOWED');
  assert.equal(SOURCE_DEFINITIONS.drugsfda.license.useType, 'PUBLIC_DOMAIN');
  assert.equal(SOURCE_DEFINITIONS.labels.license.attributionRequired, true);
  assert.equal(SOURCE_DEFINITIONS.ddinter.license.useType, 'NON_COMMERCIAL');
  assert.equal(SOURCE_DEFINITIONS.ddinter.license.commercialUse, 'PROHIBITED');
  assert.equal(SOURCE_DEFINITIONS['who-atc'].license.commercialUse, 'PROHIBITED');
  assert.equal(SOURCE_DEFINITIONS['yemen-neml-2019'].license.useType, 'UNKNOWN');
  assert.equal(SOURCE_DEFINITIONS['yemen-guidelines-2024'].verificationStatus, 'NEEDS_REVIEW');
});

// ---------------------------------------------------------------------------
// Prisma connectivity/schema queries (requires NABD_DATABASE_URL)
// ---------------------------------------------------------------------------

test('Prisma client queries the migrated clinical schema', { skip: !process.env.NABD_DATABASE_URL }, async () => {
  const prisma = new PrismaClient({ log: ['error'] });
  try {
    const ping = await prisma.$queryRawUnsafe('SELECT 1 AS ok');
    assert.equal(Number(ping[0].ok), 1);
    const applied = await prisma.$queryRawUnsafe(
      "SELECT migration_name FROM _prisma_migrations WHERE migration_name = '20261217120000_clinical_source_records_and_import_staging'",
    );
    assert.equal(applied.length, 1);

    // Access representative models and a relation query without hard-coding counts.
    await prisma.medicalSource.findMany({ take: 1, include: { licenses: true, versions: { take: 1 } } });
    await prisma.drugProduct.findFirst({ include: { ingredients: true, dosageForm: true, route: true } });
    await prisma.drugProductIngredient.findFirst({ include: { product: true, ingredient: true } });
    await prisma.clinicalImportBatch.findMany({ take: 1, include: { errors: true } });
    await prisma.clinicalSourceRecord.findFirst({ include: { sections: true } });
    await prisma.drugClassification.findFirst();
    await prisma.clinicalGuidelineVersion.findFirst({ include: { guideline: true } });

    assert.equal(await prisma.localMarketProduct.count(), 0);
    assert.equal(await prisma.localProductPrice.count(), 0);

    // No importer may auto-approve clinical knowledge or promote DDInter candidates.
    assert.equal(await prisma.drugProduct.count({ where: { reviewStatus: 'APPROVED' } }), 0);
    assert.equal(await prisma.activeIngredient.count({ where: { reviewStatus: 'APPROVED' } }), 0);
    assert.equal(await prisma.clinicalGuidelineVersion.count({ where: { reviewStatus: 'APPROVED' } }), 0);
    assert.equal(await prisma.clinicalSourceRecord.count({ where: { reviewStatus: 'APPROVED' } }), 0);
    assert.equal(await prisma.drugInteraction.count(), 0);
    assert.equal(await prisma.drugSafetyRule.count(), 0);
    assert.equal(await prisma.drugClassification.count({ where: { parentId: { not: null } } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
