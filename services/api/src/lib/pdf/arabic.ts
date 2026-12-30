import bidiFactory from 'bidi-js';

const bidi = bidiFactory();

const LRI = '\u2066';
const PDI = '\u2069';
const LRM = '\u200E';

const ARABIC_RANGE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Latin/numeric tokens keep left-to-right order inside an RTL paragraph when
 * isolated with LRI/PDI. The expression intentionally allows internal spaces,
 * dates, codes, emails, signed numbers, percentages and currency suffixes.
 */
const LTR_TOKEN =
  /[+\-]?[A-Za-z0-9][A-Za-z0-9 _@.,:/%+\-]*[A-Za-z0-9%]|[+\-]?[A-Za-z0-9_]/g;

export type BaseDirection = 'rtl' | 'ltr';

export type VisualRun = {
  text: string;
  rtl: boolean;
  level: number;
};

export function containsArabic(text: string): boolean {
  return ARABIC_RANGE.test(text);
}

export function detectBaseDirection(text: string): BaseDirection {
  return containsArabic(text) ? 'rtl' : 'ltr';
}

/**
 * Wrap LTR tokens in Unicode isolates so bidi-js does not flip dates, codes,
 * percentages or phone numbers that sit inside Arabic text.
 */
export function isolateLtrTokens(text: string): string {
  return text.replace(LTR_TOKEN, (token) => `${LRI}${token}${PDI}`);
}

function isWrapperMark(code: number): boolean {
  return code === 0x2066 || code === 0x2069 || code === 0x200e;
}

/**
 * Resolve logical text into visually ordered, direction-homogeneous runs.
 *
 * pdf-lib/fontkit shapes each drawText call in logical order; passing a whole
 * mixed-direction line flips Arabic segments. Drawing these pre-ordered runs
 * one by one keeps Arabic shaping correct while placing Latin tokens, mirrored
 * punctuation and numbers in their Unicode bidi visual order (UBA L2).
 */
export function buildVisualRuns(text: string, baseDir: BaseDirection = detectBaseDirection(text)): VisualRun[] {
  if (!text) return [];
  const source = baseDir === 'rtl' ? isolateLtrTokens(text) : text;
  const levels = bidi.getEmbeddingLevels(source, baseDir).levels;
  const runs: VisualRun[] = [];
  let active: VisualRun | null = null;
  let index = 0;
  for (const ch of source) {
    const code = ch.codePointAt(0) ?? 0;
    const units = code > 0xffff ? 2 : 1;
    if (isWrapperMark(code)) {
      // Keep the index aligned with the UTF-16 level array, but never emit
      // isolation marks into the PDF text stream.
      index += units;
      continue;
    }
    const level = levels[index] ?? (baseDir === 'rtl' ? 1 : 0);
    const rtl = level % 2 === 1;
    const visualChar = rtl ? (bidi.getMirroredCharacter(ch) ?? ch) : ch;
    if (!active || active.rtl !== rtl) {
      active = { text: '', rtl, level };
      runs.push(active);
    }
    active.text += visualChar;
    index += units;
  }

  return reorderRuns(runs);
}

/**
 * Unicode Bidi Algorithm L2: from the highest level down to the lowest odd
 * level, reverse contiguous sequences whose level is at least the current one.
 */
function reorderRuns(runs: VisualRun[]): VisualRun[] {
  if (!runs.length) return runs;
  let ordered = runs.map((run) => ({ ...run }));
  const maxLevel = Math.max(...ordered.map((run) => run.level), 0);
  for (let level = maxLevel; level >= 1; level -= 1) {
    let cursor = 0;
    while (cursor < ordered.length) {
      if (ordered[cursor].level >= level) {
        let end = cursor;
        while (end + 1 < ordered.length && ordered[end + 1].level >= level) end += 1;
        ordered = [
          ...ordered.slice(0, cursor),
          ...ordered.slice(cursor, end + 1).reverse(),
          ...ordered.slice(end + 1),
        ];
        cursor = end + 1;
      } else {
        cursor += 1;
      }
    }
  }
  return ordered;
}

export const BIDI_MARKS = { LRI, PDI, LRM } as const;
