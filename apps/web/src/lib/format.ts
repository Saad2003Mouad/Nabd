import type { Locale } from './i18n';

export function formatMoney(value: number, currency = 'YER', locale: Locale = 'ar') {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    style: 'currency',
    currency,
    numberingSystem: 'latn',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number, locale: Locale = 'ar') {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    numberingSystem: 'latn',
  }).format(value);
}

export function formatDate(value: Date | string, locale: Locale = 'ar', options?: Intl.DateTimeFormatOptions) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    calendar: 'gregory',
    numberingSystem: 'latn',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatShortDate(value: Date | string, locale: Locale = 'ar') {
  return formatDate(value, locale, { day: '2-digit', month: 'short' });
}

export function formatTime(value: Date | string, locale: Locale = 'ar') {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(date);
}

export function formatDateTime(value: Date | string, locale: Locale = 'ar') {
  return `${formatDate(value, locale)} · ${formatTime(value, locale)}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
}

export function relativeTime(value: Date | string, locale: Locale = 'ar') {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = date.getTime() - Date.now();
  const minutes = Math.round(diff / 60_000);
  const formatter = new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar' : 'en', { numeric: 'auto' });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return formatter.format(days, 'day');
  return formatter.format(Math.round(days / 30), 'month');
}

export function dayName(date: Date | string, locale: Locale = 'ar') {
  const value = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { weekday: 'long' }).format(value);
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function atTime(date: Date, hours: number, minutes = 0) {
  const copy = new Date(date);
  copy.setHours(hours, minutes, 0, 0);
  return copy;
}
