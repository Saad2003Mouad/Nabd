export function formatDateTime(value: string | null | undefined, timeZone: string | undefined, ar: boolean) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timeZone || 'Asia/Aden',
  }).format(date);
}

export function formatDate(value: string | null | undefined, timeZone: string | undefined, ar: boolean) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: timeZone || 'Asia/Aden',
  }).format(date);
}

const APPOINTMENT_STATUS: Record<string, { ar: string; en: string }> = {
  PENDING: { ar: 'بانتظار التأكيد', en: 'Pending' },
  CONFIRMED: { ar: 'مؤكد', en: 'Confirmed' },
  CHECKED_IN: { ar: 'تم الحضور', en: 'Checked in' },
  IN_PROGRESS: { ar: 'جارٍ', en: 'In progress' },
  COMPLETED: { ar: 'مكتمل', en: 'Completed' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
  NO_SHOW: { ar: 'لم يحضر', en: 'No-show' },
};

const ORDER_STATUS: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' },
  ORDERED: { ar: 'مطلوب', en: 'Ordered' },
  COLLECTED: { ar: 'تم الجمع', en: 'Collected' },
  IN_PROGRESS: { ar: 'قيد التنفيذ', en: 'In progress' },
  COMPLETED: { ar: 'مكتمل', en: 'Completed' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
  ISSUED: { ar: 'صادرة', en: 'Issued' },
  DISPENSED: { ar: 'مصروفة', en: 'Dispensed' },
};

const FLAG_LABEL: Record<string, { ar: string; en: string }> = {
  LOW: { ar: 'منخفض', en: 'Low' },
  HIGH: { ar: 'مرتفع', en: 'High' },
  CRITICAL: { ar: 'حرج', en: 'Critical' },
  ABNORMAL: { ar: 'غير طبيعي', en: 'Abnormal' },
  HH: { ar: 'حرج مرتفع', en: 'Critical high' },
  LL: { ar: 'حرج منخفض', en: 'Critical low' },
};

export function statusLabel(status: string, ar: boolean, kind: 'appointment' | 'order' = 'appointment') {
  const map = kind === 'appointment' ? APPOINTMENT_STATUS : ORDER_STATUS;
  return map[status]?.[ar ? 'ar' : 'en'] ?? status;
}

export function flagLabel(flag: string | null, ar: boolean) {
  if (!flag) return '';
  return FLAG_LABEL[flag]?.[ar ? 'ar' : 'en'] ?? flag;
}

export function fileNumberLabel(value: string | null | undefined, ar: boolean) {
  return value ? `${ar ? 'ملف' : 'File'} ${value}` : '';
}
