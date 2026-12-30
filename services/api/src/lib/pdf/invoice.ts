import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { detectBaseDirection } from './arabic';
import { drawParagraph, drawSingleLine, measureVisualText, wrapParagraph } from './draw';
import { PDF_FONTS, loadPdfFontBytes } from './fonts';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CONTENT_RIGHT = PAGE_WIDTH - MARGIN;

const COLORS: Record<'navy' | 'blue' | 'lightBlue' | 'slate' | 'muted' | 'line' | 'white' | 'red' | 'emerald' | 'amber' | 'softSlate', RGB> = {
  navy: rgb(0.043, 0.2, 0.314),
  blue: rgb(0.114, 0.373, 0.541),
  lightBlue: rgb(0.922, 0.961, 0.988),
  slate: rgb(0.18, 0.25, 0.33),
  muted: rgb(0.42, 0.48, 0.55),
  line: rgb(0.855, 0.89, 0.914),
  white: rgb(1, 1, 1),
  red: rgb(0.835, 0.114, 0.22),
  emerald: rgb(0.059, 0.463, 0.431),
  amber: rgb(0.71, 0.42, 0.05),
  softSlate: rgb(0.965, 0.973, 0.98),
};

export type InvoicePdfItem = {
  description: string;
  quantity: string | number;
  unitPrice: string | number;
  total: string | number;
};

export type InvoicePdfPayment = {
  amount: string | number;
  method: string;
  paidAt?: Date | string | null;
  reference?: string | null;
};

export type InvoicePdfInput = {
  organization: {
    name: string;
    legalName?: string | null;
    phone?: string | null;
    email?: string | null;
    city?: string | null;
    countryCode?: string | null;
    timezone?: string | null;
  };
  patient: {
    name: string;
    fileNumber: string;
  };
  invoice: {
    number: string;
    status: string;
    currency: string;
    subtotal: string | number;
    tax: string | number;
    total: string | number;
    issuedAt?: Date | string | null;
    dueAt?: Date | string | null;
    paidAt?: Date | string | null;
    createdAt?: Date | string | null;
    items: InvoicePdfItem[];
    payments: InvoicePdfPayment[];
  };
  generatedAt?: Date;
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'مسودة',
  ISSUED: 'صادرة',
  PARTIALLY_PAID: 'مدفوعة جزئيًا',
  PAID: 'مدفوعة',
  VOID: 'ملغاة',
  REFUNDED: 'مستردة',
  OVERDUE: 'متأخرة',
};

const METHOD_LABELS: Record<string, string> = {
  CASH: 'نقدًا',
  CARD: 'بطاقة',
  BANK_TRANSFER: 'تحويل بنكي',
  WALLET: 'محفظة إلكترونية',
  OTHER: 'أخرى (تأمين/يدوي)',
};

function toNumber(value: string | number | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatAmount(value: string | number, currency: string): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toNumber(value));
  return `${formatted} ${currency}`;
}

function formatQuantity(value: string | number): string {
  const numeric = toNumber(value);
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(numeric);
}

function formatDate(value: Date | string | null | undefined, timeZone: string): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

type Fonts = { regular: PDFFont; semiBold: PDFFont };
type Layout = { page: PDFPage; y: number; fonts: Fonts; pageCount: number };

function drawPageChrome(page: PDFPage, fonts: Fonts) {
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 60,
    width: PAGE_WIDTH,
    height: 60,
    color: COLORS.navy,
  });
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 63,
    width: PAGE_WIDTH,
    height: 3,
    color: COLORS.red,
  });
  drawSingleLine(page, 'NABD', {
    x: MARGIN,
    y: PAGE_HEIGHT - 39,
    size: 21,
    font: fonts.semiBold,
    color: COLORS.white,
    align: 'left',
    baseDir: 'ltr',
  });
  drawSingleLine(page, 'منصة نبض للرعاية الصحية', {
    x: MARGIN,
    width: CONTENT_WIDTH,
    y: PAGE_HEIGHT - 35,
    size: 10,
    font: fonts.semiBold,
    color: COLORS.white,
    align: 'right',
    baseDir: 'rtl',
  });
}

function drawHeader(ctx: { doc: PDFDocument; fonts: Fonts; pages: PDFPage[] }): Layout {
  const page = ctx.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  ctx.pages.push(page);
  drawPageChrome(page, ctx.fonts);
  return { page, y: PAGE_HEIGHT - 82, fonts: ctx.fonts, pageCount: ctx.pages.length };
}

function newPage(ctx: { doc: PDFDocument; fonts: Fonts; pages: PDFPage[] }, layout: Layout): Layout {
  const next = drawHeader(ctx);
  layout.page = next.page;
  layout.y = next.y;
  layout.pageCount = next.pageCount;
  return layout;
}

function ensureSpace(
  ctx: { doc: PDFDocument; fonts: Fonts; pages: PDFPage[] },
  layout: Layout,
  needed: number,
): Layout {
  if (layout.y - needed < 84) return newPage(ctx, layout);
  return layout;
}

function clampLines(lines: string[], maxLines: number): string[] {
  if (lines.length <= maxLines) return lines;
  const trimmed = lines.slice(0, maxLines);
  trimmed[trimmed.length - 1] = `${trimmed[trimmed.length - 1]}…`;
  return trimmed;
}

function drawSectionTitle(layout: Layout, title: string) {
  drawSingleLine(layout.page, title, {
    x: MARGIN,
    width: CONTENT_WIDTH,
    y: layout.y,
    size: 10,
    font: layout.fonts.semiBold,
    color: COLORS.blue,
    align: 'right',
    baseDir: 'rtl',
  });
}

function drawInfoCard(
  layout: Layout,
  options: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    lines: Array<{ text: string; bold?: boolean; muted?: boolean }>;
  },
) {
  const { page, fonts } = layout;
  page.drawRectangle({
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    color: COLORS.softSlate,
    borderColor: COLORS.line,
    borderWidth: 0.7,
  });
  let cursorY = options.y + options.height - 17;
  drawSingleLine(page, options.title, {
    x: options.x + 12,
    width: options.width - 24,
    y: cursorY,
    size: 8,
    font: fonts.semiBold,
    color: COLORS.blue,
    align: 'right',
    baseDir: 'rtl',
  });
  cursorY -= 17;
  for (const line of options.lines) {
    const nextY = drawParagraph(page, line.text, {
      x: options.x + 12,
      y: cursorY,
      width: options.width - 24,
      size: line.bold ? 11 : 8.5,
      lineHeight: line.bold ? 15 : 12.5,
      font: line.bold ? fonts.semiBold : fonts.regular,
      color: line.muted ? COLORS.muted : COLORS.slate,
      align: 'right',
      maxLines: 2,
    });
    cursorY = nextY - 1;
  }
}

function drawItemsHeader(layout: Layout) {
  const { page, fonts } = layout;
  const barTop = layout.y;
  page.drawRectangle({
    x: MARGIN,
    y: barTop - 28,
    width: CONTENT_WIDTH,
    height: 28,
    color: COLORS.lightBlue,
  });
  const baseline = barTop - 18;
  drawSingleLine(page, 'البيان', {
    x: 293, width: 260, y: baseline, size: 9, font: fonts.semiBold, color: COLORS.navy, align: 'right', baseDir: 'rtl',
  });
  drawSingleLine(page, 'الكمية', {
    x: 233, width: 60, y: baseline, size: 9, font: fonts.semiBold, color: COLORS.navy, align: 'right', baseDir: 'rtl',
  });
  drawSingleLine(page, 'سعر الوحدة', {
    x: 143, width: 90, y: baseline, size: 9, font: fonts.semiBold, color: COLORS.navy, align: 'right', baseDir: 'rtl',
  });
  drawSingleLine(page, 'الإجمالي', {
    x: 42, width: 101, y: baseline, size: 9, font: fonts.semiBold, color: COLORS.navy, align: 'right', baseDir: 'rtl',
  });
  layout.y = barTop - 28;
}

function drawTotalsRow(layout: Layout, label: string, value: string, opts: { strong?: boolean; tone?: 'muted' | 'emerald' | 'amber' } = {}) {
  const { page, fonts } = layout;
  const rowHeight = opts.strong ? 27 : 21;
  const baseline = layout.y - rowHeight + 7;
  if (opts.strong) {
    page.drawRectangle({
      x: 293,
      y: layout.y - rowHeight,
      width: 260,
      height: rowHeight,
      color: COLORS.lightBlue,
    });
  }
  drawSingleLine(page, label, {
    x: 385,
    width: 160,
    y: baseline,
    size: opts.strong ? 10 : 9,
    font: opts.strong ? fonts.semiBold : fonts.regular,
    color: opts.strong ? COLORS.navy : COLORS.slate,
    align: 'right',
    baseDir: 'rtl',
  });
  const valueColor = opts.tone === 'emerald'
    ? COLORS.emerald
    : opts.tone === 'amber'
      ? COLORS.amber
      : opts.strong
        ? COLORS.navy
        : COLORS.slate;
  drawSingleLine(page, value, {
    x: 300,
    width: 80,
    y: baseline,
    size: opts.strong ? 10.5 : 9,
    font: opts.strong ? fonts.semiBold : fonts.regular,
    color: valueColor,
    align: 'right',
    baseDir: 'ltr',
  });
  layout.y -= rowHeight;
}

/**
 * Render a tenant-scoped invoice as an on-demand Arabic/English PDF.
 * Arabic text is shaped by fontkit and drawn through bidi-resolved visual runs
 * so mixed tokens (invoice numbers, dates, money) keep their order.
 */
export async function renderInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const [regularBytes, semiBoldBytes] = await Promise.all([
    loadPdfFontBytes(PDF_FONTS.regular),
    loadPdfFontBytes(PDF_FONTS.semiBold),
  ]);

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Invoice ${input.invoice.number}`);
  doc.setAuthor(input.organization.name);
  doc.setSubject('NABD invoice');
  doc.setCreator('NABD');
  doc.setProducer('NABD');

  const fonts: Fonts = {
    regular: await doc.embedFont(regularBytes),
    semiBold: await doc.embedFont(semiBoldBytes),
  };
  const pages: PDFPage[] = [];
  const ctx = { doc, fonts, pages };
  const layout = drawHeader(ctx);
  const timeZone = input.organization.timezone || 'Asia/Aden';
  const currency = input.invoice.currency || 'YER';

  // Title + status pill
  drawParagraph(layout.page, 'فاتورة خدمات', {
    x: MARGIN,
    width: CONTENT_WIDTH,
    y: layout.y - 8,
    size: 23,
    lineHeight: 30,
    font: fonts.semiBold,
    color: COLORS.navy,
    align: 'right',
    baseDir: 'rtl',
  });
  const statusLabel = STATUS_LABELS[input.invoice.status] ?? input.invoice.status;
  const statusText = `الحالة: ${statusLabel}`;
  const pillWidth = Math.max(112, measureVisualText(statusText, fonts.semiBold, 9, 'rtl') + 26);
  layout.page.drawRectangle({
    x: MARGIN,
    y: layout.y - 31,
    width: pillWidth,
    height: 24,
    color: COLORS.lightBlue,
    borderColor: COLORS.blue,
    borderWidth: 0.6,
  });
  drawSingleLine(layout.page, statusText, {
    x: MARGIN,
    width: pillWidth,
    y: layout.y - 23,
    size: 9,
    font: fonts.semiBold,
    color: COLORS.blue,
    align: 'center',
    baseDir: 'rtl',
  });
  layout.y -= 46;

  // Invoice metadata card
  const metaTop = layout.y;
  layout.page.drawRectangle({
    x: MARGIN,
    y: metaTop - 72,
    width: CONTENT_WIDTH,
    height: 72,
    color: COLORS.lightBlue,
  });
  const metaColumns = [
    { x: 293, width: 247, label: 'رقم الفاتورة', value: input.invoice.number },
    { x: 168, width: 112, label: 'تاريخ الإصدار', value: formatDate(input.invoice.issuedAt ?? input.invoice.createdAt ?? input.generatedAt, timeZone) },
    { x: 54, width: 102, label: 'تاريخ الاستحقاق', value: formatDate(input.invoice.dueAt, timeZone) },
  ];
  for (const column of metaColumns) {
    drawSingleLine(layout.page, column.label, {
      x: column.x,
      width: column.width,
      y: metaTop - 24,
      size: 8,
      font: fonts.regular,
      color: COLORS.muted,
      align: 'right',
      baseDir: 'rtl',
    });
    drawSingleLine(layout.page, column.value, {
      x: column.x,
      width: column.width,
      y: metaTop - 46,
      size: 11,
      font: fonts.semiBold,
      color: COLORS.navy,
      align: 'right',
      baseDir: detectBaseDirection(column.value),
    });
  }
  drawSingleLine(layout.page, `العملة: ${currency}`, {
    x: 293,
    width: 247,
    y: metaTop - 62,
    size: 7.5,
    font: fonts.regular,
    color: COLORS.muted,
    align: 'right',
    baseDir: 'rtl',
  });
  layout.y = metaTop - 72 - 18;

  // Organization and patient cards
  const cardHeight = 86;
  drawInfoCard(layout, {
    x: 302,
    y: layout.y - cardHeight,
    width: 251,
    height: cardHeight,
    title: 'مقدم الخدمة',
    lines: [
      { text: input.organization.name, bold: true },
      {
        text: [input.organization.legalName, [input.organization.city, input.organization.countryCode].filter(Boolean).join(', ')]
          .filter(Boolean)
          .join(' — ') || '—',
        muted: true,
      },
      {
        text: [input.organization.phone, input.organization.email].filter(Boolean).join(' · ') || '—',
        muted: true,
      },
    ],
  });
  drawInfoCard(layout, {
    x: MARGIN,
    y: layout.y - cardHeight,
    width: 251,
    height: cardHeight,
    title: 'المريض',
    lines: [
      { text: input.patient.name, bold: true },
      { text: `رقم الملف: ${input.patient.fileNumber}`, muted: true },
    ],
  });
  layout.y -= cardHeight + 20;

  // Items table
  ensureSpace(ctx, layout, 90);
  drawItemsHeader(layout);
  const items = input.invoice.items.length ? input.invoice.items : [{ description: '—', quantity: 1, unitPrice: 0, total: 0 }];
  items.forEach((item, index) => {
    const description = item.description.trim() || '—';
    const descriptionLines = clampLines(
      wrapParagraph(description, fonts.regular, 9, 244, detectBaseDirection(description)),
      4,
    );
    const rowHeight = Math.max(24, descriptionLines.length * 12.5 + 9);
    if (layout.y - rowHeight < 96) {
      newPage(ctx, layout);
      drawItemsHeader(layout);
    }
    const rowTop = layout.y;
    if (index % 2 === 1) {
      layout.page.drawRectangle({
        x: MARGIN,
        y: rowTop - rowHeight,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: COLORS.softSlate,
      });
    }
    layout.page.drawLine({
      start: { x: MARGIN, y: rowTop - rowHeight },
      end: { x: CONTENT_RIGHT, y: rowTop - rowHeight },
      thickness: 0.5,
      color: COLORS.line,
    });
    let lineY = rowTop - 15;
    for (const line of descriptionLines) {
      drawSingleLine(layout.page, line, {
        x: 293,
        width: 250,
        y: lineY,
        size: 9,
        font: fonts.regular,
        color: COLORS.slate,
        align: 'right',
        baseDir: detectBaseDirection(description),
      });
      lineY -= 12.5;
    }
    drawSingleLine(layout.page, formatQuantity(item.quantity), {
      x: 233,
      width: 60,
      y: rowTop - 15,
      size: 8.5,
      font: fonts.regular,
      color: COLORS.slate,
      align: 'right',
      baseDir: 'ltr',
    });
    drawSingleLine(layout.page, formatAmount(item.unitPrice, currency), {
      x: 137,
      width: 96,
      y: rowTop - 15,
      size: 8.5,
      font: fonts.regular,
      color: COLORS.slate,
      align: 'right',
      baseDir: 'ltr',
    });
    drawSingleLine(layout.page, formatAmount(item.total, currency), {
      x: 42,
      width: 101,
      y: rowTop - 15,
      size: 8.5,
      font: fonts.semiBold,
      color: COLORS.navy,
      align: 'right',
      baseDir: 'ltr',
    });
    layout.y = rowTop - rowHeight;
  });

  // Totals
  const payments = input.invoice.payments ?? [];
  const paid = payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0);
  const total = toNumber(input.invoice.total);
  const remaining = Math.max(0, total - paid);
  const totalsHeight = 27 + 21 * 4 + 12;
  ensureSpace(ctx, layout, totalsHeight);
  layout.y -= 16;
  drawSectionTitle(layout, 'ملخص المبالغ');
  layout.y -= 10;
  drawTotalsRow(layout, 'المجموع الفرعي', formatAmount(input.invoice.subtotal, currency));
  drawTotalsRow(layout, 'الضريبة', formatAmount(input.invoice.tax, currency));
  drawTotalsRow(layout, 'الإجمالي', formatAmount(input.invoice.total, currency), { strong: true });
  drawTotalsRow(layout, 'المدفوع', formatAmount(paid, currency), { tone: 'emerald' });
  drawTotalsRow(layout, 'المتبقي', formatAmount(remaining, currency), { tone: remaining > 0 ? 'amber' : 'emerald' });

  // Registered manual payments
  if (payments.length) {
    ensureSpace(ctx, layout, 50);
    layout.y -= 14;
    drawSectionTitle(layout, 'المدفوعات المسجلة');
    layout.y -= 6;
    for (const payment of payments) {
      ensureSpace(ctx, layout, 20);
      const methodLabel = METHOD_LABELS[payment.method] ?? payment.method;
      const dateLabel = formatDate(payment.paidAt, timeZone);
      const line = `${methodLabel} · ${formatAmount(payment.amount, currency)} · ${dateLabel}`;
      layout.y = drawParagraph(layout.page, line, {
        x: MARGIN,
        y: layout.y - 11,
        width: CONTENT_WIDTH,
        size: 8.5,
        lineHeight: 14,
        font: fonts.regular,
        color: COLORS.slate,
        align: 'right',
        maxLines: 2,
      });
    }
  }

  // Closing note
  ensureSpace(ctx, layout, 54);
  layout.y -= 12;
  layout.page.drawLine({
    start: { x: MARGIN, y: layout.y + 4 },
    end: { x: CONTENT_RIGHT, y: layout.y + 4 },
    thickness: 0.5,
    color: COLORS.line,
  });
  drawParagraph(layout.page, 'صدرت هذه الفاتورة إلكترونيًا عند الطلب عبر منصة نبض (NABD). تسجيل الدفعات يدوي داخل المنصة ولا تتضمن بوابة دفع إلكتروني.', {
    x: MARGIN,
    width: CONTENT_WIDTH,
    y: layout.y - 12,
    size: 8,
    lineHeight: 12.5,
    font: fonts.regular,
    color: COLORS.muted,
    align: 'right',
    maxLines: 2,
  });

  // Footers on every page
  const totalPages = pages.length;
  pages.forEach((page, index) => {
    page.drawLine({
      start: { x: MARGIN, y: 44 },
      end: { x: CONTENT_RIGHT, y: 44 },
      thickness: 0.5,
      color: COLORS.line,
    });
    drawSingleLine(page, `Page ${index + 1} / ${totalPages}`, {
      x: MARGIN,
      y: 30,
      size: 7.5,
      font: fonts.regular,
      color: COLORS.muted,
      align: 'left',
      baseDir: 'ltr',
    });
    drawSingleLine(page, `${input.organization.name} · ${input.invoice.number}`, {
      x: MARGIN,
      width: CONTENT_WIDTH,
      y: 30,
      size: 7.5,
      font: fonts.regular,
      color: COLORS.muted,
      align: 'right',
      baseDir: 'rtl',
    });
  });

  return doc.save();
}
