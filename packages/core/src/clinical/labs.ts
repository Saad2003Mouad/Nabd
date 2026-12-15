import type {
  LabIntelligenceSummary,
  LabOrderRecord,
  LabPoint,
  LabResultRecord,
  LabTrend,
  LabTrendStatus,
} from './types';

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

export function parseNumericLabValue(value?: string | null): number | null {
  if (!value) return null;
  const cleaned = value.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseReferenceRange(input?: string | null): { low?: number; high?: number } | null {
  if (!input) return null;
  const text = input
    .replace(/[–—−]/g, '-')
    .replace(/[≤]/g, '<')
    .replace(/[≥]/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;

  const range = text.match(/(-?\d+(?:\.\d+)?)\s*(?:-|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (range) {
    const low = Number(range[1]);
    const high = Number(range[2]);
    if (Number.isFinite(low) && Number.isFinite(high) && low <= high) return { low, high };
  }

  const upper = text.match(/(?:<|less than|up to|not more than)\s*(-?\d+(?:\.\d+)?)/i);
  if (upper) {
    const high = Number(upper[1]);
    if (Number.isFinite(high)) return { high };
  }

  const lower = text.match(/(?:>|greater than|more than|at least)\s*(-?\d+(?:\.\d+)?)/i);
  if (lower) {
    const low = Number(lower[1]);
    if (Number.isFinite(low)) return { low };
  }

  return null;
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

function statusFor(value: number, flag?: string | null, range?: { low?: number; high?: number } | null): LabTrendStatus {
  const fromFlag = normalizeFlag(flag);
  if (fromFlag) return fromFlag;
  if (!range) return 'UNKNOWN';
  if (range.low !== undefined && value < range.low) return 'LOW';
  if (range.high !== undefined && value > range.high) return 'HIGH';
  return 'NORMAL';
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

export function buildLabIntelligence(orders: LabOrderRecord[]): LabIntelligenceSummary {
  const rows = flattenLabResults(orders);
  const numericRows = rows.filter((row): row is FlatLabResult & { numericValue: number } => row.numericValue !== null);

  const groups = new Map<string, (FlatLabResult & { numericValue: number })[]>();
  for (const row of numericRows) {
    const key = `${normalizeTestKey(row.result.testName)}::${normalizeUnit(row.result.unit)}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const trends: LabTrend[] = [];
  for (const [key, group] of groups) {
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
    const referenceRange =
      [...group].reverse().find((row) => row.result.referenceRange)?.result.referenceRange ?? null;
    const range = parseReferenceRange(referenceRange);
    const status = statusFor(latest.value, latest.flag, range);
    const previousStatus = previousRow
      ? statusFor(previousRow.numericValue, previousRow.result.flag, parseReferenceRange(previousRow.result.referenceRange) ?? range)
      : null;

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
      testName: latestRow.result.testName,
      unit: latestRow.result.unit,
      points,
      latest,
      previous,
      delta,
      deltaPercent,
      direction,
      referenceRange,
      range,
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
  const newAbnormalities = trends.filter((trend) => trend.newAbnormal);

  return {
    totalResults: rows.length,
    numericResults: numericRows.length,
    abnormal,
    critical,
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
