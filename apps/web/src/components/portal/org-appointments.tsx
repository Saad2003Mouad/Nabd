'use client';

import { useMemo, useState } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, Plus, Search, Clock, CheckCircle2, XCircle,
  UserRound, Stethoscope, MapPin, X, Info, Filter, Download,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { organizationAppointments, demoDoctors, organizationServices } from '@/lib/demo-data';
import { addDays, formatDate } from '@/lib/format';

type Row = { id: string; time: string; patient: string; doctor: string; service: string; status: string; branch: string };

const statusFilters = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'مؤكد', ar: 'مؤكد', en: 'Confirmed' },
  { key: 'بانتظار', ar: 'بانتظار', en: 'Waiting' },
  { key: 'جارٍ', ar: 'جارٍ', en: 'In progress' },
  { key: 'مكتمل', ar: 'مكتمل', en: 'Completed' },
];

const statusTone: Record<string, string> = {
  'مكتمل': 'bg-emerald-50 text-emerald-700',
  'جارٍ': 'bg-blue-50 text-blue-700',
  'بانتظار': 'bg-amber-50 text-amber-700',
  'مؤكد': 'bg-slate-100 text-slate-600',
};

export function OrgAppointments({ locale }: { locale: Locale }) {
  const [rows, setRows] = useState<Row[]>(organizationAppointments);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [dayOffset, setDayOffset] = useState(0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patient: '', doctor: demoDoctors[0].name, service: organizationServices[0].name, time: '12:00' });

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        const matchesStatus = status === 'all' || row.status === status;
        const matchesQuery = !query.trim() || `${row.patient} ${row.doctor} ${row.service}`.includes(query.trim());
        return matchesStatus && matchesQuery;
      }),
    [rows, status, query],
  );

  const counts = {
    total: rows.length,
    done: rows.filter((row) => row.status === 'مكتمل').length,
    waiting: rows.filter((row) => row.status === 'بانتظار').length,
    confirmed: rows.filter((row) => row.status === 'مؤكد').length,
  };

  function addAppointment(event: React.FormEvent) {
    event.preventDefault();
    if (!form.patient.trim()) return;
    setRows((current) => [
      ...current,
      {
        id: `new_${Date.now()}`,
        time: form.time,
        patient: form.patient,
        doctor: form.doctor,
        service: form.service,
        status: 'مؤكد',
        branch: 'حدة',
      },
    ]);
    setOpen(false);
    setForm((current) => ({ ...current, patient: '' }));
  }

  const date = addDays(new Date(), dayOffset);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المواعيد' : 'Appointments'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'كل مواعيد المؤسسة عبر الفروع — مع إدارة الحضور والتأكيد.' : 'All organization appointments across branches, with check-in and confirmation.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy-800">
            <Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير' : 'Export'}
          </button>
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white transition hover:bg-navy-900">
            <Plus className="h-4 w-4" /> {locale === 'ar' ? 'موعد جديد' : 'New appointment'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي اليوم' : 'Today total', value: counts.total, icon: CalendarDays, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'مكتمل' : 'Completed', value: counts.done, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'بانتظار' : 'Waiting', value: counts.waiting, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'مؤكد' : 'Confirmed', value: counts.confirmed, icon: UserRound, tone: 'bg-blue-50 text-blue-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setDayOffset((value) => value - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50" aria-label="Previous day">
              {locale === 'ar' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <span className="min-w-[150px] rounded-lg bg-slate-50 px-3 py-2 text-center text-[10px] font-bold text-navy-900">
              {formatDate(date, locale, { weekday: 'short', day: '2-digit', month: 'short' })}
            </span>
            <button type="button" onClick={() => setDayOffset((value) => value + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50" aria-label="Next day">
              {locale === 'ar' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {dayOffset !== 0 && (
              <button type="button" onClick={() => setDayOffset(0)} className="rounded-lg px-2 py-1 text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'اليوم' : 'Today'}</button>
            )}
          </div>

          <div className="relative ms-auto w-full sm:w-56">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={locale === 'ar' ? 'ابحث باسم المريض أو الطبيب…' : 'Search patient or doctor…'}
              className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10"
            />
          </div>
          <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[10px] font-bold text-slate-500">
            <Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'الفلاتر' : 'Filters'}
          </button>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2 no-scrollbar">
          {statusFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setStatus(filter.key)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-[9px] font-bold transition',
                status === filter.key ? 'bg-navy-800 text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100',
              )}
            >
              {locale === 'ar' ? filter.ar : filter.en}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الوقت' : 'Time'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الخدمة' : 'Service'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الفرع' : 'Branch'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id} className="transition hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-[10px] font-semibold text-slate-500">{row.time}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-[9px] font-bold text-navy-800">{row.patient.charAt(0)}</span>
                      <span className="font-semibold text-navy-900">{row.patient}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{row.doctor}</td>
                  <td className="px-4 py-3 text-slate-500">{row.service}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1 text-[9px] text-slate-400"><MapPin className="h-3 w-3" /> {row.branch}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', statusTone[row.status] ?? 'bg-slate-50 text-slate-500')}>{row.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {row.status === 'مؤكد' && (
                        <button type="button" className="rounded-lg bg-emerald-50 px-2 py-1 text-[8px] font-bold text-emerald-700 hover:bg-emerald-100">
                          {locale === 'ar' ? 'تسجيل حضور' : 'Check in'}
                        </button>
                      )}
                      {row.status === 'بانتظار' && (
                        <button type="button" className="rounded-lg bg-blue-50 px-2 py-1 text-[8px] font-bold text-blue-700 hover:bg-blue-100">
                          {locale === 'ar' ? 'تأكيد' : 'Confirm'}
                        </button>
                      )}
                      <button type="button" className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Cancel">
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[11px] text-slate-400">{locale === 'ar' ? 'لا توجد مواعيد مطابقة.' : 'No matching appointments.'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[9px] text-slate-400">
          <span>{locale === 'ar' ? `عرض ${filtered.length} من ${rows.length}` : `Showing ${filtered.length} of ${rows.length}`}</span>
          <span className="flex items-center gap-1"><Info className="h-3 w-3" /> {locale === 'ar' ? 'البيانات تجريبية' : 'Demo data'}</span>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Close" />
          <form onSubmit={addAppointment} className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'حجز موعد يدوي' : 'Manual appointment'}</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[9px] font-semibold text-amber-700">
              {locale === 'ar' ? 'عرض تجريبي — لا يتم حفظ أي بيانات.' : 'Demo preview — nothing is saved.'}
            </p>
            <label className="mt-3 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'اسم المريض' : 'Patient name'}
              <input value={form.patient} onChange={(event) => setForm({ ...form, patient: event.target.value })} required className="h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-normal outline-none focus:border-blue-400" />
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'الطبيب' : 'Doctor'}
                <select value={form.doctor} onChange={(event) => setForm({ ...form, doctor: event.target.value })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal">
                  {demoDoctors.map((doctor) => <option key={doctor.id}>{doctor.name}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'الوقت' : 'Time'}
                <input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal" />
              </label>
            </div>
            <label className="mt-2 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'الخدمة' : 'Service'}
              <select value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal">
                {organizationServices.map((service) => <option key={service.id}>{service.name}</option>)}
              </select>
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-slate-500">{locale === 'ar' ? 'إلغاء' : 'Cancel'}</button>
              <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-[11px] font-bold text-white"><Plus className="h-3.5 w-3.5" /> {locale === 'ar' ? 'إضافة' : 'Add'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
