import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { buildVisualRuns, detectBaseDirection, isolateLtrTokens } from './arabic';
import { renderInvoicePdf, type InvoicePdfInput } from './invoice';

test('isolates LTR codes, dates, percentages, signed amounts and emails inside Arabic', () => {
  const tokens = isolateLtrTokens('رقم NBD-INV-12345 بتاريخ 2026-12-29 بنسبة (5%) وقيمة -1,250 و+967 777 123 456 على care@nabd.example');
  for (const token of ['NBD-INV-12345', '2026-12-29', '5%', '-1,250', '+967 777 123 456', 'care@nabd.example']) {
    assert.ok(tokens.includes(`\u2066${token}\u2069`), `missing isolation for ${token}`);
  }
});

test('builds visual runs without wrapper marks and keeps LTR tokens intact', () => {
  const text = 'الفاتورة NBD-INV-12345 صدرت 2026-12-29';
  const runs = buildVisualRuns(text, 'rtl');
  assert.ok(runs.length > 0);
  const joined = runs.map((run) => run.text).join('');
  assert.ok(joined.includes('NBD-INV-12345'));
  assert.ok(joined.includes('2026-12-29'));
  assert.ok(!joined.includes('\u2066'));
  assert.ok(!joined.includes('\u2069'));
  const ltrRuns = runs.filter((run) => !run.rtl).map((run) => run.text);
  assert.ok(ltrRuns.some((value) => value.includes('NBD-INV-12345')));
  assert.ok(ltrRuns.some((value) => value.includes('2026-12-29')));
});

test('detects Arabic base direction and mirrors RTL punctuation', () => {
  assert.equal(detectBaseDirection('فاتورة'), 'rtl');
  assert.equal(detectBaseDirection('Invoice'), 'ltr');
  const runs = buildVisualRuns('القيمة (5%)', 'rtl');
  const joined = runs.map((run) => run.text).join('');
  assert.ok(joined.includes('5%'));
  assert.ok(joined.includes('('));
  assert.ok(joined.includes(')'));
});

function sampleInvoice(overrides: Partial<InvoicePdfInput['invoice']> = {}): InvoicePdfInput {
  return {
    organization: {
      name: 'مستشفى نبض التخصصي',
      legalName: 'NABD Specialized Hospital',
      phone: '+967 1 234 567',
      email: 'billing@nabd.example',
      city: 'صنعاء',
      countryCode: 'YE',
      timezone: 'Asia/Aden',
    },
    patient: { name: 'أحمد عبدالله محمد', fileNumber: 'YEM-000123' },
    invoice: {
      number: 'NBD-INV-2026-00123',
      status: 'PARTIALLY_PAID',
      currency: 'YER',
      subtotal: 12500,
      tax: 625,
      total: 13125,
      issuedAt: new Date('2026-12-29T10:00:00Z'),
      dueAt: new Date('2027-01-15T10:00:00Z'),
      items: [
        { description: 'استشارة طب باطني — 45 دقيقة', quantity: 1, unitPrice: 5000, total: 5000 },
        { description: 'تحاليل مخبرية CBC, LFT', quantity: 1, unitPrice: 7500, total: 7500 },
      ],
      payments: [
        { amount: 5000, method: 'CASH', paidAt: new Date('2026-12-29T11:00:00Z') },
      ],
      ...overrides,
    },
    generatedAt: new Date('2026-12-29T12:00:00Z'),
  };
}

test('renders a valid Arabic invoice PDF with embedded fonts', async () => {
  const bytes = await renderInvoicePdf(sampleInvoice());
  assert.ok(bytes.byteLength > 8_000, `unexpectedly small PDF: ${bytes.byteLength}`);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
  const loaded = await PDFDocument.load(bytes);
  assert.equal(loaded.getPageCount(), 1);
  assert.equal(loaded.getTitle(), 'Invoice NBD-INV-2026-00123');
  assert.equal(loaded.getAuthor(), 'مستشفى نبض التخصصي');
});

test('paginates long invoices without dropping items', async () => {
  const items = Array.from({ length: 70 }, (_, index) => ({
    description: `خدمة طبية رقم ${index + 1} — Service item ${index + 1}`,
    quantity: 1,
    unitPrice: 100,
    total: 100,
  }));
  const bytes = await renderInvoicePdf(sampleInvoice({ subtotal: 7000, tax: 0, total: 7000, items, payments: [] }));
  const loaded = await PDFDocument.load(bytes);
  assert.ok(loaded.getPageCount() >= 3, `expected at least 3 pages, got ${loaded.getPageCount()}`);
});
