'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, FlaskConical, Lock, ShieldCheck, Stethoscope } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

const initialAccess = [
  {
    id: 'raha',
    ar: 'مستشفى راحة',
    en: 'Raha Hospital',
    arScope: 'الزيارات والوصفات',
    enScope: 'Visits & prescriptions',
    icon: Building2,
    active: true,
  },
  {
    id: 'ameen',
    ar: 'مختبر أمين الطبي',
    en: 'Ameen Medical Lab',
    arScope: 'نتائج المختبر فقط',
    enScope: 'Lab results only',
    icon: FlaskConical,
    active: true,
  },
  {
    id: 'salam',
    ar: 'عيادة السلام التخصصية',
    en: 'Salam Specialist Clinic',
    arScope: 'السجل الكامل',
    enScope: 'Full record',
    icon: Stethoscope,
    active: false,
  },
];

export function ConsentPreview({ locale }: { locale: Locale }) {
  const [access, setAccess] = useState(initialAccess);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const activeCount = access.filter((item) => item.active).length;

  function toggle(id: string) {
    setAccess((current) => current.map((item) => (item.id === id ? { ...item, active: !item.active } : item)));
  }

  return (
    <div className="relative">
      <div className="absolute -inset-4 rounded-[32px] bg-blue-100/40 blur-2xl" aria-hidden />
      <div className="relative rounded-[26px] border border-white bg-white p-4 shadow-float sm:p-5">
        <div className="flex items-center justify-between border-b border-line pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-navy-900">
                {locale === 'ar' ? 'موافقاتي النشطة' : 'My active consents'}
              </p>
              <p className="text-[9px] text-slate-400">
                {locale === 'ar' ? 'معاينة تفاعلية' : 'Interactive preview'}
              </p>
            </div>
          </div>
          <span className="tabular flex h-7 min-w-7 items-center justify-center rounded-full bg-navy-900 px-2 text-[11px] font-semibold text-white">
            {activeCount}
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {access.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border p-3 transition-colors duration-200',
                  item.active ? 'border-line bg-sand-50/70' : 'border-transparent bg-slate-50/60',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                    item.active ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[11px] font-bold', item.active ? 'text-navy-900' : 'text-slate-400')}>
                    {locale === 'ar' ? item.ar : item.en}
                  </p>
                  <p className="truncate text-[9px] text-slate-400">
                    {locale === 'ar' ? item.arScope : item.enScope}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.active}
                  aria-label={locale === 'ar' ? `الوصول إلى ${item.ar}` : `Access for ${item.en}`}
                  onClick={() => toggle(item.id)}
                  className={cn(
                    'flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
                    item.active ? 'bg-emerald-500' : 'bg-slate-300',
                  )}
                >
                  <span
                    className={cn(
                      'h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200',
                      item.active ? 'translate-x-4 rtl:-translate-x-4' : 'translate-x-0',
                    )}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-navy-900 px-3 py-3">
          <Lock className="h-4 w-4 shrink-0 text-blue-200" />
          <p className="text-[9px] leading-4 text-blue-100">
            {locale === 'ar'
              ? 'أنت من يقرر من يرى سجلك — ويمكنك السحب في أي وقت. كل وصول يُسجَّل.'
              : 'You decide who sees your record — revoke anytime. Every access is logged.'}
          </p>
        </div>

        <Link
          href="/patient/consent"
          className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-navy-800 transition hover:text-blue-600"
        >
          {locale === 'ar' ? 'إدارة الموافقات' : 'Manage consents'}
          <Arrow className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
