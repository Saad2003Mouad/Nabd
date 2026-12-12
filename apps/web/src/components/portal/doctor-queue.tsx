'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ListOrdered,
  Loader2,
  MapPin,
  PlayCircle,
  Stethoscope,
  Timer,
  UserX,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type QueueAppointment = {
  id: string;
  reference: string;
  status: string;
  startAt: string;
  endAt: string;
  reason: string | null;
  patientProfileId: string;
  patientName: string;
  patientPhone: string | null;
  fileNumber: string;
  organizationId: string;
  organizationName: string;
  branchName: string;
  serviceName: string;
  timeZone: string;
  timeLabel: string;
};

const NEXT_ACTION: Record<string, { status: string; ar: string; en: string; icon: typeof PlayCircle; tone: string }> = {
  PENDING: { status: 'CONFIRMED', ar: 'تأكيد', en: 'Confirm', icon: CheckCircle2, tone: 'bg-blue-50 text-blue-700' },
  CONFIRMED: { status: 'CHECKED_IN', ar: 'تسجيل وصول', en: 'Check in', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
  CHECKED_IN: { status: 'IN_PROGRESS', ar: 'بدء الزيارة', en: 'Start visit', icon: PlayCircle, tone: 'bg-blue-600 text-white' },
  IN_PROGRESS: { status: 'COMPLETED', ar: 'إنهاء الزيارة', en: 'Complete', icon: CheckCircle2, tone: 'bg-emerald-600 text-white' },
};

export function DoctorQueue({ locale, initial }: { locale: Locale; initial: QueueAppointment[] }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function update(id: string, status: string) {
    setBusyId(id);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/appointments/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الموعد.' : 'Could not update the appointment.'));
      setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الموعد.' : 'Could not update the appointment.');
    } finally {
      setBusyId('');
    }
  }

  const current = items.find((item) => item.status === 'IN_PROGRESS');
  const waiting = items.filter((item) => item.status === 'CHECKED_IN');
  const scheduled = items.filter((item) => ['PENDING', 'CONFIRMED'].includes(item.status));
  const done = items.filter((item) => ['COMPLETED', 'NO_SHOW'].includes(item.status));
  const averageWait = waiting.length ? Math.round(waiting.length * 7.5) : 0;

  function Card({ item, compact = false }: { item: QueueAppointment; compact?: boolean }) {
    const action = NEXT_ACTION[item.status];
    return (
      <article className={cn('rounded-2xl border bg-white p-3.5', item.status === 'IN_PROGRESS' ? 'border-blue-300 ring-2 ring-blue-100' : 'border-slate-200')}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="w-14 shrink-0 rounded-lg bg-slate-50 py-2 text-center">
              <p className="text-[11px] font-extrabold tabular-nums text-navy-900">{item.timeLabel}</p>
              <p className="mt-0.5 text-[8px] text-slate-400">{item.fileNumber}</p>
            </div>
            <div>
              <p className="text-[12px] font-extrabold text-navy-900">{item.patientName}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                <span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{item.serviceName}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{item.organizationName} · {item.branchName}</span>
              </p>
              {!compact && item.reason ? <p className="mt-1 text-[9px] text-slate-400">{item.reason}</p> : null}
            </div>
          </div>
          <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', item.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' : item.status === 'CHECKED_IN' ? 'bg-amber-50 text-amber-700' : item.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : item.status === 'NO_SHOW' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600')}>
            {ar
              ? { PENDING: 'قيد الانتظار', CONFIRMED: 'مؤكد', CHECKED_IN: 'وصل', IN_PROGRESS: 'قيد الزيارة', COMPLETED: 'مكتمل', NO_SHOW: 'لم يحضر' }[item.status] ?? item.status
              : { PENDING: 'Pending', CONFIRMED: 'Confirmed', CHECKED_IN: 'Checked in', IN_PROGRESS: 'In progress', COMPLETED: 'Completed', NO_SHOW: 'No show' }[item.status] ?? item.status}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <Link href={`/doctor/patients/${item.patientProfileId}?organization=${item.organizationId}`} className="text-[9px] font-bold text-blue-600">
            {ar ? 'فتح الملف الطبي' : 'Open patient chart'}
          </Link>
          <div className="flex items-center gap-2">
            {['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(item.status) ? (
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => update(item.id, 'NO_SHOW')}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-500 disabled:opacity-50"
              >
                <UserX className="h-3 w-3" /> {ar ? 'لم يحضر' : 'No show'}
              </button>
            ) : null}
            {action ? (
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => update(item.id, action.status)}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[9px] font-bold disabled:opacity-60', action.tone)}
              >
                {busyId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <action.icon className="h-3 w-3" />}
                {ar ? action.ar : action.en}
              </button>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: ar ? 'الإجمالي' : 'Total', value: items.length, icon: ListOrdered, tone: 'bg-slate-100 text-slate-600' },
          { label: ar ? 'مكتمل' : 'Done', value: done.length, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: ar ? 'بالانتظار' : 'Waiting', value: waiting.length, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: ar ? 'متوسط الانتظار' : 'Avg. wait', value: `${averageWait} ${ar ? 'د' : 'm'}`, icon: Timer, tone: 'bg-blue-50 text-blue-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4 w-4" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      {current ? (
        <section className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700 rtl:tracking-normal">{ar ? 'الزيارة الحالية' : 'Current visit'}</p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> {ar ? 'مباشر' : 'Live'}
            </span>
          </div>
          <div className="mt-3"><Card item={current} /></div>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900"><Clock className="h-4 w-4 text-amber-500" />{ar ? `قاعة الانتظار (${waiting.length})` : `Waiting room (${waiting.length})`}</h2>
          <div className="space-y-2">
            {waiting.length ? waiting.map((item) => <Card key={item.id} item={item} compact />) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-[10px] text-slate-400">{ar ? 'لا أحد في الانتظار.' : 'The waiting room is empty.'}</p>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900"><CalendarDaysIcon />{ar ? `المواعيد القادمة (${scheduled.length})` : `Upcoming (${scheduled.length})`}</h2>
          <div className="space-y-2">
            {scheduled.length ? scheduled.map((item) => <Card key={item.id} item={item} />) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد متبقية.' : 'No remaining appointments.'}</p>
            )}
          </div>
        </section>
      </div>

      {done.length ? (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900"><CheckCircle2 className="h-4 w-4 text-emerald-500" />{ar ? `انتهت (${done.length})` : `Finished (${done.length})`}</h2>
          <div className="grid gap-2 lg:grid-cols-2">{done.map((item) => <Card key={item.id} item={item} compact />)}</div>
        </section>
      ) : null}
    </div>
  );
}

function CalendarDaysIcon() {
  return <ListOrdered className="h-4 w-4 text-blue-500" />;
}
