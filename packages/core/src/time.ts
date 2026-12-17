const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const wallClockFormatters = new Map<string, Intl.DateTimeFormat>();

function dateKeyFormatter(timeZone: string) {
  let formatter = dateKeyFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dateKeyFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function wallClockFormatter(timeZone: string) {
  let formatter = wallClockFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    wallClockFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function partsToRecord(parts: Intl.DateTimeFormatPart[]) {
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
}

function assertValidTimeZone(timeZone: string) {
  try {
    wallClockFormatter(timeZone).format(new Date());
    return timeZone;
  } catch {
    return 'Asia/Aden';
  }
}

/** Calendar date (YYYY-MM-DD) as seen in a specific IANA time zone. */
export function zonedDateKey(value: Date | string, timeZone: string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const zone = assertValidTimeZone(timeZone);
  const parts = partsToRecord(dateKeyFormatter(zone).formatToParts(date));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function parseDateKey(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Converts a wall-clock time in a time zone to the matching UTC instant. */
export function wallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const zone = assertValidTimeZone(timeZone);
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const parts = partsToRecord(wallClockFormatter(zone).formatToParts(guess));
  const represented = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const offset = represented - guess.getTime();
  return new Date(guess.getTime() - offset);
}

/** UTC boundaries for one calendar day in a specific IANA time zone. */
export function zonedDayRange(dateKey: string, timeZone: string) {
  const parsed = parseDateKey(dateKey);
  if (!parsed) throw new Error('INVALID_DATE_KEY');
  const zone = assertValidTimeZone(timeZone);
  const start = wallClockToUtc(parsed.year, parsed.month, parsed.day, 0, 0, zone);
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1));
  const end = wallClockToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, zone);
  return { start, end };
}

export function weekdayForDateKey(dateKey: string) {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return null;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

export function formatTimeInZone(value: Date | string, timeZone: string, locale = 'en') {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone: assertValidTimeZone(timeZone),
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(date);
}

export function formatDateInZone(value: Date | string, timeZone: string, locale = 'en') {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone: assertValidTimeZone(timeZone),
    calendar: 'gregory',
    numberingSystem: 'latn',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Day-of-week (0=Sunday) plus HH:mm for a given instant in a time zone. */
export function localDayAndTime(value: Date, timeZone: string) {
  const zone = assertValidTimeZone(timeZone);
  const parts = partsToRecord(wallClockFormatter(zone).formatToParts(value));
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    dateKey,
    dayOfWeek: weekdayForDateKey(dateKey) ?? 0,
    time: `${parts.hour}:${parts.minute}`,
  };
}
