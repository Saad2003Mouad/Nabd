'use client';

import { useState } from 'react';
import {
  BadgeCheck, Building2, Stethoscope, Clock, FileText, CheckCircle2, XCircle, AlertTriangle,
  X, Search, ShieldCheck, Download, ChevronRight, Info, UserCheck, FileCheck2,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { adminOrganizations, adminDoctors } from '@/lib/demo-data';

type QueueItem = {
  id: string;
  kind: 'ORG' | 'DOCTOR';
  name: string;
  meta: string;
  city?: string;
  license?: string;
  submitted: string;
  status: string;
  docs: number;
};

const orgItems: QueueItem[] = adminOrganizations.map((organization) => ({
  id: organization.id,
  kind: 'ORG',
  name: organization.name,
  meta: `${organization.type} · ${organization.city}`,
  city: organization.city,
  submitted: organization.submitted,
  status: organization.status,
  docs: organization.docs,
}));

const doctorItems: QueueItem[] = adminDoctors.map((doctor) => ({
  id: doctor.id,
  kind: 'DOCTOR',
  name: doctor.name,
  meta: `${doctor.specialty} · ${doctor.license}`,
  license: doctor.license,
  submitted: doctor.submitted,
  status: doctor.status,
  docs: doctor.docs,
}));

const documentNames = [
  'السجل التجاري',
  'ترخيص وزارة الصحة',
  'الهوية الرسمية للمالك',
  'شهادة التأمين المهني',
  'عقد المقر',
  'قائمة الأطباء',
];

export function AdminVerification({ locale, initialTab = 'orgs' }: { locale: Locale; initialTab?: 'orgs' | 'doctors' }) {
  const [tab, setTab] = useState<'orgs' | 'doctors'>(initialTab);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [decision, setDecision] = useState<string | null>(null);

  const source = tab === 'orgs' ? orgItems : doctorItems;
  const filtered = source.filter((item) => {
    const matchesStatus = status === 'all' || item.status === status;
    const matchesQuery = !query.trim() || `${item.name} ${item.meta}`.includes(query.trim());
    return matchesStatus && matchesQuery;
  });

  const statusLabel = (value: string) =>
    value === 'UNDER_REVIEW' ? (locale === 'ar' ? 'قيد المراجعة' : 'Under review')
      : value === 'SUBMITTED' ? (locale === 'ar' ? 'جديد' : 'Submitted')
        : value === 'ADDITIONAL_INFO_REQUIRED' ? (locale === 'ar' ? 'معلومات إضافية' : 'Info required')
          : value === 'APPROVED' ? (locale === 'ar' ? 'معتمد' : 'Approved')
            : value;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'طابور الاعتماد' : 'Verification queue'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'مراجعة طلبات المؤسسات والأطباء — قرار موثق لكل طلب.' : 'Review organization and doctor applications — an audited decision for each request.'}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-800">
          <Clock className="h-3.5 w-3.5" /> {locale === 'ar' ? 'أقدم طلب: قبل 4 أيام' : 'Oldest request: 4 days ago'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'طلبات معلقة' : 'Pending requests', value: orgItems.filter((item) => item.status !== 'APPROVED').length + doctorItems.filter((item) => item.status !== 'APPROVED').length, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'مؤسسات' : 'Organizations', value: orgItems.length, icon: Building2, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'أطباء' : 'Doctors', value: doctorItems.length, icon: Stethoscope, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'معلومات مطلوبة' : 'Info requested', value: [...orgItems, ...doctorItems].filter((item) => item.status === 'ADDITIONAL_INFO_REQUIRED').length, icon: AlertTriangle, tone: 'bg-red-50 text-red-500' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="flex rounded-xl bg-slate-100 p-0.5">
            {[
              { key: 'orgs' as const, label: locale === 'ar' ? 'المؤسسات' : 'Organizations', count: orgItems.length },
              { key: 'doctors' as const, label: locale === 'ar' ? 'الأطباء' : 'Doctors', count: doctorItems.length },
            ].map((item) => (
              <button key={item.key} type="button" onClick={() => { setTab(item.key); setStatus('all'); }} className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[10px] font-bold transition', tab === item.key ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500')}>
                {item.label} <span className={cn('rounded-full px-1.5 text-[7px]', tab === item.key ? 'bg-blue-50 text-blue-700' : 'bg-slate-200 text-slate-500')}>{item.count}</span>
              </button>
            ))}
          </div>

          <div className="relative ms-auto w-full sm:w-56">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'بحث…' : 'Search…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 rounded-xl border border-slate-200 px-2 text-[9px] font-semibold text-slate-500">
            <option value="all">{locale === 'ar' ? 'كل الحالات' : 'All statuses'}</option>
            <option value="SUBMITTED">{locale === 'ar' ? 'جديد' : 'Submitted'}</option>
            <option value="UNDER_REVIEW">{locale === 'ar' ? 'قيد المراجعة' : 'Under review'}</option>
            <option value="ADDITIONAL_INFO_REQUIRED">{locale === 'ar' ? 'معلومات إضافية' : 'Info required'}</option>
          </select>
        </div>

        <div className="divide-y divide-slate-100">
          {filtered.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50/50">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', item.kind === 'ORG' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600')}>
                {item.kind === 'ORG' ? <Building2 className="h-4 w-4" /> : <Stethoscope className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-bold text-navy-900">{item.name}</p>
                <p className="truncate text-[9px] text-slate-400">{item.meta}</p>
              </div>
              <div className="flex items-center gap-1.5 text-[8px] text-slate-400">
                <FileText className="h-3 w-3" /> {item.docs} {locale === 'ar' ? 'مستندات' : 'docs'}
              </div>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold',
                item.status === 'UNDER_REVIEW' ? 'bg-blue-50 text-blue-700' :
                item.status === 'SUBMITTED' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700')}>
                {statusLabel(item.status)}
              </span>
              <span className="hidden text-[8px] text-slate-400 sm:block">{item.submitted}</span>
              <button type="button" onClick={() => { setSelected(item); setDecision(null); }} className="inline-flex h-7 items-center gap-1 rounded-lg bg-navy-800 px-2.5 text-[8px] font-bold text-white hover:bg-navy-900">
                {locale === 'ar' ? 'مراجعة' : 'Review'} <ChevronRight className={cn('h-3 w-3', locale === 'ar' && 'rotate-180')} />
              </button>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="px-5 py-10 text-center text-[11px] text-slate-400">{locale === 'ar' ? 'لا توجد طلبات مطابقة.' : 'No matching requests.'}</p>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-[10px] leading-5 text-blue-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        {locale === 'ar' ? 'كل قرار اعتماد أو رفض يُسجَّل مع هوية المراجع والوقت والسبب. لا يمكن حذف قرارات الاعتماد من السجل.' : 'Every approve/reject decision is logged with reviewer identity, time, and reason. Verification decisions cannot be deleted from the log.'}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setSelected(null)} aria-label="Close" />
          <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', selected.kind === 'ORG' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600')}>
                  {selected.kind === 'ORG' ? <Building2 className="h-5 w-5" /> : <Stethoscope className="h-5 w-5" />}
                </span>
                <div>
                  <h2 className="text-sm font-bold text-navy-900">{selected.name}</h2>
                  <p className="text-[9px] text-slate-400">{selected.meta}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700">{statusLabel(selected.status)}</span>
                <span className="text-[8px] text-slate-400">{locale === 'ar' ? 'أُرسل' : 'Submitted'} {selected.submitted}</span>
                {selected.license && <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[8px] text-slate-500">{selected.license}</span>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'المستندات' : 'Documents'}</h3>
                  <button type="button" className="flex items-center gap-1 text-[8px] font-bold text-blue-600"><Download className="h-3 w-3" /> {locale === 'ar' ? 'تنزيل الكل' : 'Download all'}</button>
                </div>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {documentNames.slice(0, selected.docs).map((document) => (
                    <div key={document} className="flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-2">
                      <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span className="flex-1 truncate text-[9px] font-semibold text-navy-900">{document}</span>
                      <span className="text-[7px] font-bold text-emerald-600">{locale === 'ar' ? 'سليم' : 'OK'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <h3 className="text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'ملاحظة المراجع' : 'Reviewer note'}</h3>
                <textarea rows={2} placeholder={locale === 'ar' ? 'اكتب سبب القرار أو المعلومات المطلوبة…' : 'Write the decision reason or required info…'} className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] outline-none focus:border-blue-400" />
              </div>

              {decision && (
                <div className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-[10px] font-semibold', decision === 'approve' ? 'bg-emerald-50 text-emerald-700' : decision === 'reject' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700')}>
                  {decision === 'approve' ? <CheckCircle2 className="h-3.5 w-3.5" /> : decision === 'reject' ? <XCircle className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                  {locale === 'ar' ? 'تم تسجيل القرار تجريبيًا — لا يتم حفظه فعليًا.' : 'Decision recorded in the demo — not persisted.'}
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" onClick={() => setDecision('approve')} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-[10px] font-bold text-white hover:bg-emerald-700"><UserCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'اعتماد' : 'Approve'}</button>
                <button type="button" onClick={() => setDecision('info')} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-[10px] font-bold text-white hover:bg-amber-600"><AlertTriangle className="h-3.5 w-3.5" /> {locale === 'ar' ? 'طلب معلومات' : 'Request info'}</button>
                <button type="button" onClick={() => setDecision('reject')} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-red-50 text-[10px] font-bold text-red-600 ring-1 ring-red-200 hover:bg-red-100"><XCircle className="h-3.5 w-3.5" /> {locale === 'ar' ? 'رفض' : 'Reject'}</button>
              </div>
              <p className="flex items-center justify-center gap-1 text-[8px] text-slate-400"><Info className="h-3 w-3" /> {locale === 'ar' ? 'يتطلب الاعتماد صلاحية مراجع معتمد.' : 'Approval requires a verified reviewer permission.'}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
