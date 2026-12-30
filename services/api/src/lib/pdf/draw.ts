import type { PDFFont, PDFPage, RGB } from 'pdf-lib';
import { buildVisualRuns, containsArabic, type BaseDirection } from './arabic';

export type TextAlign = 'left' | 'right' | 'center';

export type DrawParagraphOptions = {
  x: number;
  y: number;
  width?: number;
  size?: number;
  font: PDFFont;
  color: RGB;
  align?: TextAlign;
  lineHeight?: number;
  baseDir?: BaseDirection;
  maxLines?: number;
  opacity?: number;
};

export function measureVisualText(
  text: string,
  font: PDFFont,
  size: number,
  baseDir: BaseDirection = containsArabic(text) ? 'rtl' : 'ltr',
): number {
  return buildVisualRuns(text, baseDir).reduce((total, run) => total + font.widthOfTextAtSize(run.text, size), 0);
}

/**
 * Word-wrap logical text while measuring each bidi-resolved run. Arabic text
 * cannot be measured on the raw logical string because neutral marks and
 * isolation characters are stripped before drawing.
 */
export function wrapParagraph(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number | undefined,
  baseDir: BaseDirection,
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (!maxWidth || measureVisualText(paragraph, font, size, baseDir) <= maxWidth) {
      lines.push(paragraph);
      continue;
    }
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measureVisualText(candidate, font, size, baseDir) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawLine(
  page: PDFPage,
  line: string,
  options: {
    x: number;
    y: number;
    width?: number;
    size: number;
    font: PDFFont;
    color: RGB;
    align: TextAlign;
    baseDir: BaseDirection;
    opacity?: number;
  },
) {
  if (!line) return;
  const runs = buildVisualRuns(line, options.baseDir);
  const totalWidth = runs.reduce((total, run) => total + options.font.widthOfTextAtSize(run.text, options.size), 0);
  const areaWidth = options.width ?? totalWidth;
  let cursor = options.x;
  if (options.align === 'right') cursor = options.x + areaWidth - totalWidth;
  else if (options.align === 'center') cursor = options.x + (areaWidth - totalWidth) / 2;
  for (const run of runs) {
    page.drawText(run.text, {
      x: cursor,
      y: options.y,
      size: options.size,
      font: options.font,
      color: options.color,
      ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
    });
    cursor += options.font.widthOfTextAtSize(run.text, options.size);
  }
}

/**
 * Draw a multi-line paragraph and return the baseline y ready for the next
 * block (already advanced by one line height).
 */
export function drawParagraph(page: PDFPage, text: string, options: DrawParagraphOptions): number {
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? size * 1.65;
  const baseDir = options.baseDir ?? (containsArabic(text) ? 'rtl' : 'ltr');
  const lines = wrapParagraph(text, options.font, size, options.width, baseDir);
  const visible = options.maxLines ? lines.slice(0, options.maxLines) : lines;
  let y = options.y;
  for (const line of visible) {
    drawLine(page, line, {
      x: options.x,
      y,
      width: options.width,
      size,
      font: options.font,
      color: options.color,
      align: options.align ?? (baseDir === 'rtl' ? 'right' : 'left'),
      baseDir,
      opacity: options.opacity,
    });
    y -= lineHeight;
  }
  return y;
}

export function drawSingleLine(
  page: PDFPage,
  text: string,
  options: Omit<DrawParagraphOptions, 'lineHeight'>,
): void {
  const size = options.size ?? 10;
  const baseDir = options.baseDir ?? (containsArabic(text) ? 'rtl' : 'ltr');
  drawLine(page, text, {
    x: options.x,
    y: options.y,
    width: options.width,
    size,
    font: options.font,
    color: options.color,
    align: options.align ?? (baseDir === 'rtl' ? 'right' : 'left'),
    baseDir,
    opacity: options.opacity,
  });
}
