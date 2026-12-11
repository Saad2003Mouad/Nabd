'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users, Search, UserPlus, Filter, ChevronRight, AlertTriangle, X, ShieldCheck, Phone,
  Mail, CalendarDays, Wallet, FileText, Activity,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';

type Patient = {
  id: string;
  name: string;
  file: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  lastVisit: string;
  next: string;
  conditions: string[];
  allergies: string[];
  consent: 'FULL' | 'LIMITED' | 'NONE' | 'EXPIRED';
  balance: number;
  status: 'ACTIVE' | 'INACTIVE';
};

const patients: Patient[] = [
  { id: 'p1', name: 'أمل محمد الحميري', file: 'NBD-10428', age: 32, gender: 'أنثى', phone: '+967 77 123 4567', email: 'amal@nabd.demo', lastVisit: 'قبل 18 يومًا', next: 'اليوم 4:30 م', conditions: ['ضغط الدم'], allergies: ['بنسلين'], consent: 'FULL', balance: 0, status: 'ACTIVE' },
  { id: 'p2', name: 'محمد أحمد الصلاحي', file: 'NBD-10311', age: 45, gender: 'ذكر', phone: '+967 77 234 5678', email: 'mohammed@nabd.demo', lastVisit: 'اليوم', next: '—', conditions: [], allergies: [], consent: 'LIMITED', balance: 10000, status: 'ACTIVE' },
  { id: 'p3', name: 'هدى علي العزي', file: 'NBD-10502', age: 29, gender: 'أنثى', phone: '+967 73 345 6789', email: 'huda@nabd.demo', lastVisit: 'اليوم', next: '—', conditions: ['صداع نصفي'], allergies: ['أسبرين'], consent: 'FULL', balance: 8000, status: 'ACTIVE' },
  { id: 'p4', name: 'خالد صالح الشرعبي', file: 'NBD-10290', age: 58, gender: 'ذكر', phone: '+967 71 456 7890', email: 'khaled@nabd.demo', lastVisit: 'قبل 3 أيام', next: 'اليوم 10:30 ص', conditions: ['سكري نوع 2', 'ضغط الدم'], allergies: [], consent: 'FULL', balance: 0, status: 'ACTIVE' },
  { id: 'p5', name: 'ريم عبدالله القاضي', file: 'NBD-10611', age: 34, gender: 'أنثى', phone: '+967 77 567 8901', email: 'reem@nabd.demo', lastVisit: 'قبل شهر', next: 'اليوم 11:00 ص', conditions: [], allergies: [], consent: 'LIMITED', balance: 5000, status: 'ACTIVE' },
  { id: 'p6', name: 'عبدالله ناصر المطري', file: 'NBD-10188', age: 41, gender: 'ذكر', phone: '+967 73 678 9012', email: 'abdullah@nabd.demo', lastVisit: 'قبل أسبوع', next: 'اليوم 11:30 ص', conditions: ['ربو'], allergies: ['غبار'], consent: 'FULL', balance: 0, status: 'ACTIVE' },
  { id: 'p7', name: 'نجاة محمد المقطري', file: 'NBD-10722', age: 37, gender: 'أنثى', phone: '+967 71 789 0123', email: 'najat@nabd.demo', lastVisit: 'قبل شهرين', next: 'غدًا 9:00 ص', conditions: ['فقر دم'], allergies: [], consent: 'EXPIRED', balance: 0, status: 'INACTIVE' },
  { id: 'p8', name: 'طارق سالم الشرعبي', file: 'NBD-10801', age: 52, gender: 'ذكر', phone: '+967 77 890 1234', email: 'tariq@nabd.demo', lastVisit: 'قبل 5 أيام', next: '—', conditions: ['كوليسترول'], allergies: [], consent: 'FULL', balance: 15000, status: 'ACTIVE' },
];

const consentMeta = {
  FULL: { ar: 'موافقة كاملة', en: 'Full consent', tone: 'bg-emerald-50 text-emerald-700' },
  LIMITED: { ar: 'موافقة محدودة', en: 'Limited consent', tone: 'bg-amber-50 text-amber-700' },
  NONE: { ar: 'بدون موافقة', en: 'No consent', tone: 'bg-red-50 text-red-600' },
  EXPIRED: { ar: 'منتهية', en: 'Expired', tone: 'bg-slate-100 text-slate-500' },
} as const;

export function OrgPatients({ locale }: { locale: Locale }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'ACTIVE' | 'INACTIVE'>('all');
  const [selected, setSelected] = useState<Patient | null>(null);

  const filtered = useMemo(
    () =>
      patients.filter((patient) => {
        const matchesTab = tab === 'all' || patient.status === tab;
        const matchesQuery = !query.trim() || `${patient.name} ${patient.file} ${patient.phone}`.includes(query.trim());
        return matchesTab && matchesQuery;
      }),
    [query, tab],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المرضى' : 'Patients'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'سجلات المرضى داخل المؤسسة — الوصول يخضع للموافقة والعلاقة العلاجية.' : 'Organization patient records — access requires consent and a care relationship.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
          <UserPlus className="h-4 w-4" /> {locale === 'ar' ? 'تسجيل مريض' : 'Register patient'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي المرضى' : 'Total patients', value: '1,248', icon: Users, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'موافقات كاملة' : 'Full consent', value: '1,102', icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'موافقات محدودة' : 'Limited consent', value: '112', icon: Activity, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'أرصدة مستحقة' : 'Outstanding', value: formatMoney(340000, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'الاسم، رقم الملف، أو الهاتف…' : 'Name, file number, or phone…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <div className="flex gap-1">
            {[
              { key: 'all' as const, ar: 'الكل', en: 'All' },
              { key: 'ACTIVE' as const, ar: 'نشط', en: 'Active' },
              { key: 'INACTIVE' as const, ar: 'غير نشط', en: 'Inactive' },
            ].map((item) => (
              <button key={item.key} type="button" onClick={() => setTab(item.key)} className={cn('rounded-full px-3 py-1.5 text-[9px] font-bold', tab === item.key ? 'bg-navy-800 text-white' : 'bg-slate-50 text-slate-500')}>
                {locale === 'ar' ? item.ar : item.en}
              </button>
            ))}
          </div>
          <button type="button" className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[9px] font-bold text-slate-500">
            <Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تصفية متقدمة' : 'Advanced'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الملف' : 'File'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'آخر زيارة' : 'Last visit'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'القادم' : 'Next'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الموافقة' : 'Consent'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الرصيد' : 'Balance'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((patient) => {
                const consent = consentMeta[patient.consent];
                return (
                  <tr key={patient.id} onClick={() => setSelected(patient)} className="cursor-pointer transition hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-navy-800">{patient.name.charAt(0)}</span>
                        <div>
                          <p className="font-bold text-navy-900">{patient.name}</p>
                          <p className="text-[8px] text-slate-400">{patient.gender} · {patient.age} {locale === 'ar' ? 'سنة' : 'yrs'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[9px] text-slate-500">{patient.file}</td>
                    <td className="px-4 py-3 text-slate-500">{patient.lastVisit}</td>
                    <td className="px-4 py-3">
                      <span className={cn('flex items-center gap-1 text-[9px] font-semibold', patient.next !== '—' ? 'text-blue-600' : 'text-slate-300')}>
                        <CalendarDays className="h-3 w-3" /> {patient.next}
                      </span>
                    </td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', consent.tone)}>{locale === 'ar' ? consent.ar : consent.en}</span></td>
                    <td className="px-4 py-3">
                      <span className={cn('text-[10px] font-bold', patient.balance > 0 ? 'text-red-500' : 'text-slate-400')}>{patient.balance > 0 ? formatMoney(patient.balance, 'YER', locale) : '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-400"><ChevronRight className={cn('h-3.5 w-3.5', locale === 'ar' && 'rotate-180')} /></span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setSelected(null)} aria-label="Close" />
          <aside className="absolute inset-y-0 end-0 flex w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'ملخص المريض' : 'Patient summary'}</h2>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-lg font-extrabold text-navy-800">{selected.name.charAt(0)}</span>
                <div>
                  <p className="text-sm font-bold text-navy-900">{selected.name}</p>
                  <p className="text-[10px] text-slate-400">{selected.file} · {selected.gender} · {selected.age}</p>
                  <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-[8px] font-bold', consentMeta[selected.consent].tone)}>
                    {locale === 'ar' ? consentMeta[selected.consent].ar : consentMeta[selected.consent].en}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-2 text-[10px]">
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"><Phone className="h-3.5 w-3.5 text-slate-400" /><span dir="ltr">{selected.phone}</span></div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"><Mail className="h-3.5 w-3.5 text-slate-400" /><span dir="ltr">{selected.email}</span></div>
              </div>

              <div className="mt-4">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">{locale === 'ar' ? 'التنبيهات الطبية' : 'Clinical flags'}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selected.allergies.map((allergy) => (
                    <span key={allergy} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-[9px] font-bold text-red-600"><AlertTriangle className="h-2.5 w-2.5" /> {allergy}</span>
                  ))}
                  {selected.conditions.map((condition) => (
                    <span key={condition} className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-700">{condition}</span>
                  ))}
                  {!selected.allergies.length && !selected.conditions.length && <span className="text-[9px] text-slate-300">{locale === 'ar' ? 'لا يوجد' : 'None'}</span>}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-[10px]">
                <div className="rounded-xl border border-slate-100 p-3"><p className="text-slate-400">{locale === 'ar' ? 'آخر زيارة' : 'Last visit'}</p><p className="mt-0.5 font-bold text-navy-900">{selected.lastVisit}</p></div>
                <div className="rounded-xl border border-slate-100 p-3"><p className="text-slate-400">{locale === 'ar' ? 'الموعد القادم' : 'Next visit'}</p><p className="mt-0.5 font-bold text-navy-900">{selected.next}</p></div>
                <div className="rounded-xl border border-slate-100 p-3"><p className="text-slate-400">{locale === 'ar' ? 'الرصيد' : 'Balance'}</p><p className={cn('mt-0.5 font-bold', selected.balance > 0 ? 'text-red-500' : 'text-emerald-600')}>{selected.balance > 0 ? formatMoney(selected.balance, 'YER', locale) : (locale === 'ar' ? 'مسدد' : 'Settled')}</p></div>
                <div className="rounded-xl border border-slate-100 p-3"><p className="text-slate-400">{locale === 'ar' ? 'الحالة' : 'Status'}</p><p className="mt-0.5 font-bold text-navy-900">{selected.status === 'ACTIVE' ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'غير نشط' : 'Inactive')}</p></div>
              </div>

              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-[9px] leading-4 text-blue-800">
                <ShieldCheck className="mb-1 h-3.5 w-3.5" />
                {locale === 'ar' ? 'الوصول للسجل الكامل يتطلب موافقة نشطة وعلاقة علاجية. محاولات الوصول تُسجَّل.' : 'Full record access requires active consent and a care relationship. Access attempts are logged.'}
              </div>

              <div className="mt-4 grid gap-2">
                <Link href="/doctor/patients/amal" className="flex h-10 items-center justify-center gap-2 rounded-xl bg-navy-800 text-[11px] font-bold text-white"><FileText className="h-4 w-4" /> {locale === 'ar' ? 'فتح الملف الطبي' : 'Open medical chart'}</Link>
                <button type="button" className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 text-[11px] font-bold text-navy-800"><CalendarDays className="h-4 w-4" /> {locale === 'ar' ? 'حجز موعد' : 'Book appointment'}</button>
              </div>
              <p className="mt-2 text-center text-[8px] text-slate-400">{locale === 'ar' ? 'عرض تجريبي — بيانات وهمية.' : 'Demo preview — fictional data.'}</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
