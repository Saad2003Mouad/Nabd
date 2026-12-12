'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Search,
  Stethoscope,
  UserX,
  XCircle,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { StatusBadge } from './ui';

export type OrgAppointmentRow = {
  id: string;
  reference: string;
  startAt: string;
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  patientName: string;
  patientPhone: string | null;
  doctorName: string;
  serviceName: string;
  branchName: string;
  status: string;
  reason: string | null;
  amount: number;
  currency: string;
};

type Filter = 'today' | 'upcoming' | 'history' | 'all';

export function OrgAppointments({
  locale,
  rows,
  todayKey,
}: {
  locale: Locale;
  rows: OrgAppointmentRow[];
  todayKey: string;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [filter, setFilter] = useState<Filter>('today');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const visible = useMemo(() => {
    const now = Date.now();
    return rows
      .filter((row) => {
        if (filter === 'today') return row.dateKey === todayKey;
        if (filter === 'upcoming') return new Date(row.startAt).getTime() >= now && row.dateKey !== todayKey;
        if (filter === 'history') return new Date(row.startAt).getTime() < now && row.dateKey !== todayKey;
        return true;
      })
      .filter((row) => status === 'all' || row.status === status)
      .filter((row) => !query.trim() || `${row.patientName} ${row.doctorName} ${row.reference} ${row.serviceName}`.toLowerCase().includes(query.trim().toLowerCase()));
  }, [rows, filter, status, query, todayKey]);

  const counts = {
    today: rows.filter((row) => row.dateKey === todayKey).length,
    confirmed: rows.filter((row) => row.status === 'CONFIRMED').length,
    waiting: rows.filter((row) => row.status === 'CHECKED_IN').length,
    completed: rows.filter((row) => row.status === 'COMPLETED').length,
  };

  async function update(id: string, next: string) {
    if (next === 'CANCELLED' && !window.confirm(ar ? 'إلغاء هذا الموعد؟' : 'Cancel this appointment?')) return;
    setBusyId(id);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/appointments/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الموعد.' : 'Could not update the appointment.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الموعد.' : 'Could not update the appointment.');
    } finally {
      setBusyId('');
    }
  }

  const filters: Array<{ key: Filter; ar: string; en: string }> = [
    { key: 'today', ar: 'اليوم', en: 'Today' },
    { key: 'upcoming', ar: 'قادمة', en: 'Upcoming' },
    { key: 'history', ar: 'سابقة', en: 'History' },
    { key: 'all', ar: 'الكل', en: 'All' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: ar ? 'مواعيد اليوم' : 'Today', value: counts.today, icon: CalendarDays, tone: 'bg-blue-50 text-blue-600' },
          { label: ar ? 'مؤكدة' : 'Confirmed', value: counts.confirmed, icon: CheckCircle2, tone: 'bg-slate-100 text-slate-600' },
          { label: ar ? 'بالانتظار' : 'Waiting', value: counts.waiting, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: ar ? 'مكتملة' : 'Completed', value: counts.completed, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${stat.tone}`}><stat.icon className="h-4 w-4" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {filters.map((item) => (
              <button key={item.key} type="button" onClick={() => setFilter(item.key)} className={cn('h-8 rounded-lg px-3 text-[9px] font-bold', filter === item.key ? 'bg-navy-900 text-white' : 'text-slate-500 hover:bg-slate-50')}>
                {ar ? item.ar : item.en}
              </button>
            ))}
          </div>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[9px] font-semibold text-slate-600">
            <option value="all">{ar ? 'كل الحالات' : 'All statuses'}</option>
            <option value="PENDING">{ar ? 'قيد الانتظار' : 'Pending'}</option>
            <option value="CONFIRMED">{ar ? 'مؤكد' : 'Confirmed'}</option>
            <option value="CHECKED_IN">{ar ? 'وصل' : 'Checked in'}</option>
            <option value="IN_PROGRESS">{ar ? 'قيد الزيارة' : 'In progress'}</option>
            <option value="COMPLETED">{ar ? 'مكتمل' : 'Completed'}</option>
            <option value="CANCELLED">{ar ? 'ملغي' : 'Cancelled'}</option>
            <option value="NO_SHOW">{ar ? 'لم يحضر' : 'No show'}</option>
          </select>
          <label className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ar ? 'ابحث بالمريض أو الطبيب أو الرقم…' : 'Search patient, doctor, or reference…'} className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 ps-8 pe-2 text-[10px] outline-none focus:border-blue-400 focus:bg-white" />
          </label>
        </div>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      {visible.length ? (
        <div className="space-y-2">
          {visible.map((row) => (
            <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="w-20 shrink-0 rounded-lg bg-slate-50 py-2 text-center">
                  <p className="text-[10px] font-extrabold text-navy-900">{row.timeLabel}</p>
                  <p className="mt-0.5 text-[8px] text-slate-400">{row.dateLabel}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-extrabold text-navy-900">{row.patientName}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{row.doctorName}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{row.branchName}</span>
                    <span>{row.serviceName}</span>
                    <span className="font-mono text-slate-400">{row.reference}</span>
                  </p>
                  {row.reason ? <p className="mt-1 text-[9px] text-slate-400">{row.reason}</p> : null}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={row.status} locale={locale} />
                  <span className="text-[9px] font-bold text-slate-500">{new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency: row.currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(row.amount)}</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <Link href={`/org/patients?q=${encodeURIComponent(row.patientName)}`} className="text-[9px] font-bold text-blue-600">{ar ? 'ملف المريض' : 'Patient file'}</Link>
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.status === 'PENDING' ? (
                    <Action label={ar ? 'تأكيد' : 'Confirm'} tone="blue" busy={busyId === row.id} onClick={() => update(row.id, 'CONFIRMED')} />
                  ) : null}
                  {row.status === 'CONFIRMED' ? (
                    <Action label={ar ? 'تسجيل وصول' : 'Check in'} tone="emerald" busy={busyId === row.id} onClick={() => update(row.id, 'CHECKED_IN')} />
                  ) : null}
                  {['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(row.status) ? (
                    <>
                      <Action label={ar ? 'لم يحضر' : 'No show'} tone="muted" busy={busyId === row.id} onClick={() => update(row.id, 'NO_SHOW')} />
                      <Action label={ar ? 'إلغاء' : 'Cancel'} tone="rose" busy={busyId === row.id} onClick={() => update(row.id, 'CANCELLED')} icon={XCircle} />
                    </>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">
          {ar ? 'لا مواعيد مطابقة للفلاتر.' : 'No appointments match these filters.'}
        </p>
      )}
    </div>
  );
}

function Action({ label, tone, busy, onClick, icon: Icon }: { label: string; tone: 'blue' | 'emerald' | 'muted' | 'rose'; busy: boolean; onClick: () => void; icon?: typeof UserX }) {
  const tones = {
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    muted: 'border-slate-200 bg-white text-slate-500',
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
  };
  return (
    <button type="button" onClick={onClick} disabled={busy} className={cn('inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[9px] font-bold disabled:opacity-50', tones[tone])}>
      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : Icon ? <Icon className="h-3 w-3" /> : null}
      {label}
    </button>
  );
}
