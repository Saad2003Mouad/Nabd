'use client';

import { Printer } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function PrintButton({ locale }: { locale: Locale }) {
  return <button type="button" onClick={() => window.print()} className="no-print inline-flex min-h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-bold text-navy-800 hover:bg-slate-50">
    <Printer className="h-3.5 w-3.5" />{locale === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}
  </button>;
}
