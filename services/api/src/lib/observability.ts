export type LogLevel = 'info' | 'warn' | 'error';

const REDACTED = '[REDACTED]';
const MAX_STRING_LENGTH = 2000;

/**
 * Key fragments that must never be written to structured logs in clear text.
 * Covers credentials/session material and direct patient identifiers that may
 * accidentally be passed in ad-hoc metadata objects.
 */
const SENSITIVE_KEY_PATTERN =
  /pass(word|code)?|secret|token|authorization|cookie|api[-_]?key|credential|session|otp|mfa|refresh|private[-_]?key|email|phone|mobile|national|emirates|iqama|passport|address|birth|dob|full[-_]?name|patient[-_]?name|diagnosis|medication|allerg|lab[-_]?result/i;

export function redactMeta(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return { name: value.name, message: value.message.slice(0, MAX_STRING_LENGTH) };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactMeta(item, depth + 1));
  }
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactMeta(entry, depth + 1);
    }
    return output;
  }
  return String(value);
}

export function logStructured(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {},
) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(redactMeta(meta) as Record<string, unknown>),
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') console.error(serialized);
  else if (level === 'warn') console.warn(serialized);
  else console.info(serialized);
}

export function timingHeader(label: string, startedAt: number) {
  const dur = Math.max(0, Date.now() - startedAt);
  return `${label};dur=${dur}`;
}
