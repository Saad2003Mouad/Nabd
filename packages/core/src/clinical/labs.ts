import type {
  ApprovedLabKnowledge,
  ApprovedLabReferenceRange,
  ApprovedLabTest,
  ClinicalText,
  LabIntelligenceSummary,
  LabOrderRecord,
  LabPoint,
  LabResultRecord,
  LabTrend,
  LabTrendStatus,
  PatientDemographics,
} from './types';
import { evidenceIsOperationallyApproved } from './knowledge-review';

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EXTENDED_ARABIC_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function normalizeLabDigits(input: string): string {
  return input
    .replace(/[٠-٩۰-۹]/g, (char) => {
      const arabic = ARABIC_INDIC_DIGITS.indexOf(char);
      if (arabic >= 0) return String(arabic);
      return String(EXTENDED_ARABIC_INDIC_DIGITS.indexOf(char));
    })
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
    .replace(/[\u00A0\u2009\u202F]/g, ' ');
}

function parseNumericToken(rawToken: string): number | null {
  const token = rawToken.replace(/^[+-]/, '');
  const sign = rawToken.startsWith('-') ? -1 : 1;
  if (!/^\d[\d.,]*$/.test(token) || !/\d$/.test(token)) return null;

  const dots = (token.match(/\./g) ?? []).length;
  const commas = (token.match(/,/g) ?? []).length;

  let normalized: string;
  if (dots > 0 && commas > 0) {
    // Both separators present: the rightmost one is the decimal separator and
    // the other must be a valid thousands grouping (groups of three).
    const lastDot = token.lastIndexOf('.');
    const lastComma = token.lastIndexOf(',');
    if (lastComma > lastDot) {
      const integer = token.slice(0, lastComma);
      const fraction = token.slice(lastComma + 1);
      if (!/^\d+$/.test(fraction)) return null;
      if (integer.includes('.')) {
        if (!/^\d{1,3}(?:\.\d{3})+$/.test(integer)) return null;
      } else if (!/^\d{1,3}$/.test(integer)) {
        return null;
      }
      normalized = `${integer.replace(/\./g, '')}.${fraction}`;
    } else {
      const integer = token.slice(0, lastDot);
      const fraction = token.slice(lastDot + 1);
      if (!/^\d+$/.test(fraction)) return null;
      if (integer.includes(',')) {
        if (!/^\d{1,3}(?:,\d{3})+$/.test(integer)) return null;
      } else if (!/^\d{1,3}$/.test(integer)) {
        return null;
      }
      normalized = `${integer.replace(/,/g, '')}.${fraction}`;
    }
  } else if (commas > 0) {
    if (commas > 1) {
      // Multiple commas can only be thousands separators.
      if (!/^\d{1,3}(?:,\d{3})+$/.test(token)) return null;
      normalized = token.replace(/,/g, '');
    } else {
      const [integer, fraction] = token.split(',');
      if (!/^\d+$/.test(integer) || !/^\d+$/.test(fraction)) return null;
      // Documented policy: a single comma followed by exactly three digits on
      // a non-zero 1-3 digit integer is a thousands separator (`1,000` -> 1000).
      // Otherwise the comma is a decimal separator (`1,5` -> 1.5).
      const isThousands = fraction.length === 3 && integer.length <= 3 && integer !== '0';
      normalized = isThousands ? `${integer}${fraction}` : `${integer}.${fraction}`;
    }
  } else if (dots > 0) {
    if (dots > 1) {
      // Multiple dots can only be thousands separators (`1.234.567`).
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(token)) return null;
      normalized = token.replace(/\./g, '');
    } else {
      const [integer, fraction] = token.split('.');
      if (!/^\d+$/.test(integer) || !/^\d+$/.test(fraction)) return null;
      normalized = `${integer}.${fraction}`;
    }
  } else {
    if (!/^\d+$/.test(token)) return null;
    normalized = token;
  }

  const parsed = Number(normalized) * sign;
  if (!Number.isFinite(parsed)) return null;
  return parsed === 0 ? 0 : parsed;
}

/**
 * Parse a single numeric laboratory value without guessing.
 *
 * Supported formats (documented policy):
 *  - dot decimal: `1.5`, `1.000` -> 1
 *  - comma decimal: `1,5` -> 1.5
 *  - thousands separators: `1,000` -> 1000, `1,234,567` -> 1234567,
 *    `1.234.567` -> 1234567
 *  - mixed separators: `1.000,5` -> 1000.5, `1,000.5` -> 1000.5
 *  - Arabic-Indic digits and Arabic decimal/thousands separators
 *
 * Rejects ranges, multiple values, malformed grouping (`1,23,456`) and any
 * other ambiguous input by returning `null`.
 */
export function parseNumericLabValue(value?: string | null): number | null {
  if (typeof value !== 'string') return null;
  let text = normalizeLabDigits(value).trim();
  if (!text) return null;

  // Optional comparator prefix such as `<0.5` or `>= 12`.
  text = text.replace(/^(?:<=|>=|≤|≥|<|>|=|~)\s*/, '');
  // Reject multiple numbers / ranges separated by characters before matching.
  const match = text.match(/^([+-]?(?:\d[\d.,]*))(?:\s*([\p{L}%µμ/·^°()\s-]+))?$/u);
  if (!match) return null;
  const [, numericToken, unitSuffix] = match;
  if (unitSuffix && /\d/.test(unitSuffix)) return null;
  return parseNumericToken(numericToken);
}

/**
 * Parse a laboratory reference range without guessing.
 *
 * Supports `low-high` / `low to high` (including Arabic `إلى`), comparator
 * ranges (`< high`, `<= high`, `> low`, `>= low`, English/Arabic wording) and
 * Arabic-Indic digits/separators. Malformed, reversed or multi-value ranges
 * return `null`.
 */
export function parseReferenceRange(input?: string | null): { low?: number; high?: number } | null {
  if (typeof input !== 'string') return null;
  const text = normalizeLabDigits(input)
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;

  const upperComparator = /^(?:<=|<|less than|up to|not more than|no more than|أقل من أو يساوي|أقل من|لا يزيد عن|حتى)\s*(.+)$/i;
  const lowerComparator = /^(?:>=|>|greater than|more than|at least|أكبر من أو يساوي|أكبر من|أكثر من|لا يقل عن)\s*(.+)$/i;

  const upperMatch = text.match(upperComparator);
  if (upperMatch) {
    const high = parseNumericLabValue(upperMatch[1]);
    return high === null ? null : { high };
  }
  const lowerMatch = text.match(lowerComparator);
  if (lowerMatch) {
    const low = parseNumericLabValue(lowerMatch[1]);
    return low === null ? null : { low };
  }

  const numberPattern = '[+-]?\\d[\\d.,]*';
  const range = text.match(
    new RegExp(`^(${numberPattern})\\s*(?:-|to|إلى)\\s*(${numberPattern})(?:\\s*([^\\d]*))?$`, 'i'),
  );
  if (!range) return null;
  const low = parseNumericLabValue(range[1]);
  const high = parseNumericLabValue(range[2]);
  if (low === null || high === null || low > high) return null;
  return { low, high };
}

function normalizeTestKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

function normalizeUnit(unit?: string | null): string {
  return (unit ?? '')
    .toLowerCase()
    .replace(/μ/g, 'u')
    .replace(/µ/g, 'u')
    .replace(/\s+/g, '');
}

function normalizeFlag(flag?: string | null): LabTrendStatus | null {
  if (!flag) return null;
  const value = flag.toLowerCase().trim();
  if (!value) return null;
  if (value.includes('crit') || value.includes('panic') || value === 'hh' || value === 'll') return 'CRITICAL';
  if (value === 'h' || value.includes('high') || value === '↑') return 'HIGH';
  if (value === 'l' || value.includes('low') || value === '↓') return 'LOW';
  if (value.includes('normal')) return 'NORMAL';
  return null;
}

function statusFor(
  value: number,
  flag?: string | null,
  range?: { low?: number; high?: number } | null,
  criticalRange?: { low?: number; high?: number } | null,
): LabTrendStatus {
  const fromFlag = normalizeFlag(flag);
  if (fromFlag === 'CRITICAL') return 'CRITICAL';
  if (criticalRange?.low !== undefined && value <= criticalRange.low) return 'CRITICAL';
  if (criticalRange?.high !== undefined && value >= criticalRange.high) return 'CRITICAL';
  if (fromFlag) return fromFlag;
  if (!range) return 'UNKNOWN';
  if (range.low !== undefined && value < range.low) return 'LOW';
  if (range.high !== undefined && value > range.high) return 'HIGH';
  return 'NORMAL';
}

function ageInYears(dateOfBirth?: Date | string | null): number | null {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth instanceof Date ? dateOfBirth : new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function toYears(value: unknown, ageUnit?: string | null): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const unit = String(ageUnit ?? 'YEARS').toUpperCase();
  if (unit === 'MONTHS') return n / 12;
  if (unit === 'DAYS') return n / 365.25;
  return n;
}

/**
 * Load approved laboratory test catalog, synonyms, operational unit conversions,
 * and evidence-backed reference ranges. Fails closed with `loaded: false` if
 * models are unavailable or error.
 */
export async function loadApprovedLabKnowledge(db: any): Promise<ApprovedLabKnowledge> {
  try {
    if (!db?.laboratoryTest?.findMany) {
      return { loaded: false, tests: [], byAlias: {} };
    }
    const rows = await db.laboratoryTest.findMany({
      where: { reviewStatus: 'APPROVED' },
      include: {
        synonyms: { select: { name: true, normalizedName: true } },
        units: { include: { unit: { select: { code: true } } } },
        conversions: {
          where: { reviewStatus: 'APPROVED' },
          include: {
            fromUnit: { select: { code: true } },
            toUnit: { select: { code: true } },
          },
        },
        referenceRanges: {
          where: { reviewStatus: 'APPROVED', reviewedAt: { not: null } },
          include: {
            unit: { select: { code: true } },
            specimen: { select: { code: true } },
            method: { select: { code: true } },
            sourceVersion: { include: { source: { select: { name: true } }, license: true } },
            evidence: { include: { evidence: { include: { source: true, sourceVersion: { include: { license: true } }, license: true } } } },
          },
        },
      },
    });

    const tests: ApprovedLabTest[] = [];
    const aliasCandidates = new Map<string, ApprovedLabTest[]>();
    for (const row of rows ?? []) {
      const preferredUnit = (row.units ?? []).find((u: any) => u.isPreferred)?.unit?.code ?? null;
      const aliases = new Set<string>([
        normalizeTestKey(row.canonicalName),
        normalizeTestKey(row.normalizedName),
        normalizeTestKey(row.code),
      ]);
      if (row.loincCode) aliases.add(normalizeTestKey(row.loincCode));
      for (const syn of row.synonyms ?? []) {
        if (syn.name) aliases.add(normalizeTestKey(syn.name));
        if (syn.normalizedName) aliases.add(normalizeTestKey(syn.normalizedName));
      }
      const ranges: ApprovedLabReferenceRange[] = [];
      for (const rr of row.referenceRanges ?? []) {
        const evidenceRows = Array.isArray(rr.evidence) ? rr.evidence : [];
        if (evidenceRows.length > 0 && !evidenceRows.some((e: any) => e?.relation === 'SUPPORTS' && e?.evidence && evidenceIsOperationallyApproved(e.evidence))) {
          continue;
        }
        ranges.push({
          id: rr.id,
          unitCode: rr.unit?.code ?? '',
          organizationId: rr.organizationId ?? null,
          specimenCode: rr.specimen?.code ?? null,
          methodCode: rr.method?.code ?? null,
          sex: rr.sex ?? null,
          pregnancyTrimester: rr.pregnancyTrimester ?? null,
          ageMinimumYears: toYears(rr.ageMinimum, rr.ageUnit),
          ageMaximumYears: toYears(rr.ageMaximum, rr.ageUnit),
          lowerLimit: rr.lowerLimit !== null && rr.lowerLimit !== undefined ? Number(rr.lowerLimit) : null,
          upperLimit: rr.upperLimit !== null && rr.upperLimit !== undefined ? Number(rr.upperLimit) : null,
          criticalLow: rr.criticalLow !== null && rr.criticalLow !== undefined ? Number(rr.criticalLow) : null,
          criticalHigh: rr.criticalHigh !== null && rr.criticalHigh !== undefined ? Number(rr.criticalHigh) : null,
          sourceName: rr.sourceVersion?.source?.name ?? null,
          notes: rr.notes ?? null,
        });
      }
      const test: ApprovedLabTest = {
        id: row.id,
        code: row.code,
        canonicalName: row.canonicalName,
        normalizedName: row.normalizedName,
        category: String(row.category ?? 'OTHER'),
        loincCode: row.loincCode ?? null,
        aliases: [...aliases].filter(Boolean),
        preferredUnitCode: preferredUnit,
        referenceRanges: ranges,
        conversions: (row.conversions ?? []).map((conv: any) => ({
          fromUnitCode: conv.fromUnit?.code ?? '',
          toUnitCode: conv.toUnit?.code ?? '',
          multiplier: Number(conv.multiplier),
          offset: Number(conv.offset ?? 0),
        })),
      };
      tests.push(test);
      for (const alias of test.aliases) {
        const list = aliasCandidates.get(alias) ?? [];
        list.push(test);
        aliasCandidates.set(alias, list);
      }
    }

    const byAlias: Record<string, ApprovedLabTest> = {};
    for (const [alias, matched] of aliasCandidates) {
      if (matched.length === 1) byAlias[alias] = matched[0];
    }
    return { loaded: true, tests, byAlias };
  } catch (error) {
    console.error('[clinical] failed to load approved lab catalog', error);
    return { loaded: false, tests: [], byAlias: {} };
  }
}

function selectApprovedRange(
  test: ApprovedLabTest,
  unit: string | null | undefined,
  options?: { patient?: PatientDemographics; organizationId?: string | null },
): ApprovedLabReferenceRange | null {
  const normUnit = normalizeUnit(unit);
  const age = ageInYears(options?.patient?.dateOfBirth);
  const patientSex = options?.patient?.gender ? String(options.patient.gender).toUpperCase() : null;
  const candidates = test.referenceRanges.filter((rr) => {
    if (normUnit && rr.unitCode && normalizeUnit(rr.unitCode) !== normUnit) return false;
    if (rr.sex && (!patientSex || patientSex === 'UNDISCLOSED' || rr.sex !== patientSex)) return false;
    if (rr.ageMinimumYears !== null && (age === null || age < rr.ageMinimumYears)) return false;
    if (rr.ageMaximumYears !== null && (age === null || age > rr.ageMaximumYears)) return false;
    if (rr.organizationId && options?.organizationId && rr.organizationId !== options.organizationId) return false;
    return true;
  });
  candidates.sort((a, b) => {
    const orgA = a.organizationId && a.organizationId === options?.organizationId ? 1 : 0;
    const orgB = b.organizationId && b.organizationId === options?.organizationId ? 1 : 0;
    if (orgA !== orgB) return orgB - orgA;
    const sexA = a.sex ? 1 : 0;
    const sexB = b.sex ? 1 : 0;
    if (sexA !== sexB) return sexB - sexA;
    const ageA = a.ageMinimumYears !== null || a.ageMaximumYears !== null ? 1 : 0;
    const ageB = b.ageMinimumYears !== null || b.ageMaximumYears !== null ? 1 : 0;
    return ageB - ageA;
  });
  return candidates[0] ?? null;
}

function convertValueUsingCatalog(
  value: number,
  fromUnit: string | null | undefined,
  test: ApprovedLabTest,
): { value: number; unit: string | null | undefined } {
  const fromNorm = normalizeUnit(fromUnit);
  const targetNorm = normalizeUnit(test.preferredUnitCode);
  if (!fromNorm || !targetNorm || fromNorm === targetNorm) {
    return { value, unit: fromUnit };
  }
  const conv = test.conversions.find(
    (c) => normalizeUnit(c.fromUnitCode) === fromNorm && normalizeUnit(c.toUnitCode) === targetNorm,
  );
  if (!conv || !Number.isFinite(conv.multiplier) || !Number.isFinite(conv.offset)) {
    return { value, unit: fromUnit };
  }
  return {
    value: round(value * conv.multiplier + conv.offset, 4),
    unit: test.preferredUnitCode,
  };
}

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export type FlatLabResult = {
  result: LabResultRecord;
  order: LabOrderRecord;
  numericValue: number | null;
  at: string;
};

export function flattenLabResults(orders: LabOrderRecord[]): FlatLabResult[] {
  const rows: FlatLabResult[] = [];
  for (const order of orders) {
    for (const result of order.results) {
      rows.push({
        result,
        order,
        numericValue: parseNumericLabValue(result.value),
        at: toIso(result.resultedAt ?? order.resultedAt ?? order.orderedAt),
      });
    }
  }
  return rows.sort((a, b) => a.at.localeCompare(b.at));
}

export function buildLabIntelligence(
  orders: LabOrderRecord[],
  options?: {
    patient?: PatientDemographics;
    labKnowledge?: ApprovedLabKnowledge;
    organizationId?: string | null;
  },
): LabIntelligenceSummary {
  const rows = flattenLabResults(orders);
  const uninterpretableResults: NonNullable<LabIntelligenceSummary['uninterpretableResults']> = [];
  for (const row of rows) {
    if (row.numericValue === null && row.result.value && row.result.value.trim().length > 0) {
      uninterpretableResults.push({
        id: row.result.id,
        testName: row.result.testName,
        raw: row.result.value,
        at: row.at,
        reason: {
          ar: 'القيمة المخبرية غير رقمية أو ملتبسة التنسيق ولم يتم تخمينها.',
          en: 'Laboratory value is non-numeric or ambiguously formatted and was not guessed.',
        },
      });
    }
  }

  const numericRows = rows.filter((row): row is FlatLabResult & { numericValue: number } => row.numericValue !== null);

  const groups = new Map<string, { testMeta: ApprovedLabTest | null; items: Array<FlatLabResult & { numericValue: number; normalizedUnit: string | null | undefined }> }>();
  for (const row of numericRows) {
    const testMeta = options?.labKnowledge?.loaded
      ? options.labKnowledge.byAlias[normalizeTestKey(row.result.testName)] ?? null
      : null;
    const converted = testMeta
      ? convertValueUsingCatalog(row.numericValue, row.result.unit, testMeta)
      : { value: row.numericValue, unit: row.result.unit };
    const testIdentity = testMeta ? testMeta.normalizedName : normalizeTestKey(row.result.testName);
    const key = `${testIdentity}::${normalizeUnit(converted.unit)}`;
    const entry = groups.get(key) ?? { testMeta, items: [] };
    entry.items.push({ ...row, numericValue: converted.value, normalizedUnit: converted.unit });
    groups.set(key, entry);
  }

  const trends: LabTrend[] = [];
  for (const [key, entry] of groups) {
    const group = entry.items;
    group.sort((a, b) => a.at.localeCompare(b.at));
    const points: LabPoint[] = group.slice(-12).map((row) => ({
      value: row.numericValue,
      raw: row.result.value ?? String(row.numericValue),
      at: row.at,
      flag: row.result.flag,
      orderId: row.order.id,
      organization: row.order.organization?.name ?? null,
    }));
    const latestRow = group[group.length - 1];
    const previousRow = group.length > 1 ? group[group.length - 2] : undefined;
    const latest = points[points.length - 1];
    const previous = points.length > 1 ? points[points.length - 2] : undefined;

    const resultReferenceRange =
      [...group].reverse().find((row) => row.result.referenceRange)?.result.referenceRange ?? null;
    const parsedResultRange = parseReferenceRange(resultReferenceRange);
    const catalogRange = entry.testMeta
      ? selectApprovedRange(entry.testMeta, latestRow.normalizedUnit, options)
      : null;

    const range: { low?: number; high?: number } | null = parsedResultRange
      ?? (catalogRange && (catalogRange.lowerLimit !== null || catalogRange.upperLimit !== null)
        ? {
            ...(catalogRange.lowerLimit !== null ? { low: catalogRange.lowerLimit } : {}),
            ...(catalogRange.upperLimit !== null ? { high: catalogRange.upperLimit } : {}),
          }
        : null);
    const criticalRange = catalogRange && (catalogRange.criticalLow !== null || catalogRange.criticalHigh !== null)
      ? {
          ...(catalogRange.criticalLow !== null ? { low: catalogRange.criticalLow } : {}),
          ...(catalogRange.criticalHigh !== null ? { high: catalogRange.criticalHigh } : {}),
        }
      : null;

    const referenceRange = resultReferenceRange
      ?? (range ? `${range.low ?? ''}–${range.high ?? ''}${latestRow.normalizedUnit ? ` ${latestRow.normalizedUnit}` : ''}` : null);
    const status = statusFor(latest.value, latest.flag, range, criticalRange);
    const interpretationBasis: LabTrend['interpretationBasis'] = normalizeFlag(latest.flag)
      ? 'LAB_FLAG'
      : parsedResultRange
        ? 'RESULT_RANGE'
        : catalogRange
          ? 'CATALOG_RANGE'
          : 'UNKNOWN';

    const previousRange = previousRow ? parseReferenceRange(previousRow.result.referenceRange) ?? range : range;
    const previousStatus = previousRow
      ? statusFor(previousRow.numericValue, previousRow.result.flag, previousRange, criticalRange)
      : null;

    const organizations = [...new Set(points.map((p) => p.organization).filter((o): o is string => Boolean(o)))];
    const mixedOrganizations = organizations.length > 1;
    const delta = previous ? round(latest.value - previous.value, 4) : undefined;
    const deltaPercent = previous && previous.value !== 0 ? round(((latest.value - previous.value) / previous.value) * 100, 2) : undefined;
    const direction: LabTrend['direction'] =
      delta === undefined || deltaPercent === undefined
        ? 'UNKNOWN'
        : Math.abs(deltaPercent) < 5
          ? 'STABLE'
          : delta > 0
            ? 'UP'
            : 'DOWN';

    trends.push({
      key,
      testName: entry.testMeta?.canonicalName ?? latestRow.result.testName,
      canonicalTestName: entry.testMeta?.canonicalName ?? null,
      loincCode: entry.testMeta?.loincCode ?? null,
      unit: latestRow.normalizedUnit ?? latestRow.result.unit,
      points,
      latest,
      previous,
      delta,
      deltaPercent,
      direction,
      referenceRange,
      range,
      criticalRange,
      rangeSource: parsedResultRange
        ? (latestRow.order.organization?.name ?? 'Lab report')
        : (catalogRange?.sourceName ?? null),
      interpretationBasis,
      uninterpretableReason:
        status === 'UNKNOWN'
          ? {
              ar: 'لا تتوفر حدود مرجعية أو علامة مخبرية صالحة؛ لا يُفترض أن النتيجة طبيعية.',
              en: 'No valid reference range or laboratory flag is available; result is marked UNKNOWN rather than assumed normal.',
            }
          : mixedOrganizations
            ? {
                ar: 'القراءات من مختبرات/مؤسسات مختلفة — تحقّق من تطابق المنهجية قبل المقارنة المباشرة.',
                en: 'Readings originate from different organizations/laboratories; verify methodology alignment before direct comparison.',
              }
            : null,
      mixedOrganizations,
      organizations,
      status,
      newAbnormal: previousStatus === 'NORMAL' && (status === 'LOW' || status === 'HIGH' || status === 'CRITICAL'),
      markedChange: deltaPercent !== undefined && Math.abs(deltaPercent) >= 20 && Math.abs(delta ?? 0) > 0.0001,
    });
  }

  const severityRank: Record<LabTrendStatus, number> = { CRITICAL: 0, HIGH: 1, LOW: 2, UNKNOWN: 3, NORMAL: 4 };
  trends.sort((a, b) => {
    const abnormalA = a.status === 'NORMAL' || a.status === 'UNKNOWN' ? 1 : 0;
    const abnormalB = b.status === 'NORMAL' || b.status === 'UNKNOWN' ? 1 : 0;
    if (abnormalA !== abnormalB) return abnormalA - abnormalB;
    const rank = severityRank[a.status] - severityRank[b.status];
    if (rank !== 0) return rank;
    return b.latest.at.localeCompare(a.latest.at);
  });

  const abnormal = trends.filter((trend) => trend.status === 'HIGH' || trend.status === 'LOW' || trend.status === 'CRITICAL').length;
  const critical = trends.filter((trend) => trend.status === 'CRITICAL').length;
  const unknown = trends.filter((trend) => trend.status === 'UNKNOWN').length;
  const newAbnormalities = trends.filter((trend) => trend.newAbnormal);

  return {
    totalResults: rows.length,
    numericResults: numericRows.length,
    abnormal,
    critical,
    unknown,
    uninterpretableResults,
    trends,
    newAbnormalities,
  };
}

export function latestNumericResult(
  orders: LabOrderRecord[],
  matcher: (testName: string) => boolean,
): { value: number; unit?: string | null; at: string; referenceRange?: string | null; flag?: string | null } | null {
  const rows = flattenLabResults(orders)
    .filter((row) => row.numericValue !== null && matcher(row.result.testName))
    .sort((a, b) => b.at.localeCompare(a.at));
  const latest = rows[0];
  if (!latest || latest.numericValue === null) return null;
  return {
    value: latest.numericValue,
    unit: latest.result.unit,
    at: latest.at,
    referenceRange: latest.result.referenceRange,
    flag: latest.result.flag,
  };
}
