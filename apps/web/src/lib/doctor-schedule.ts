import type { Locale } from './i18n';

const DAY_LABELS: Array<{ ar: string; en: string }> = [
  { ar: 'الأحد', en: 'Sun' },
  { ar: 'الاثنين', en: 'Mon' },
  { ar: 'الثلاثاء', en: 'Tue' },
  { ar: 'الأربعاء', en: 'Wed' },
  { ar: 'الخميس', en: 'Thu' },
  { ar: 'الجمعة', en: 'Fri' },
  { ar: 'السبت', en: 'Sat' },
];

export function dayList(days: number[], locale: Locale) {
  return days.map((day) => DAY_LABELS[day]?.[locale] ?? '').filter(Boolean).join(' · ');
}
