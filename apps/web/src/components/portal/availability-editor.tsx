'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Clock, Loader2, MapPin, Plus, Trash2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export type AvailabilityRow = {
  id: string;
  organizationId: string;
  organizationName: string;
  branchId: string | null;
  branchName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  appointmentType: string;
};

export type Practice = {
  organizationId: string;
  organizationName: string;
  timeZone: string;
  branches: Array<{ id: string; name: string; city: string | null }>;
  lockedBranchId: string | null;
};

const DAYS = [
  { value: 0, ar: 'الأحد', en: 'Sunday' },
  { value: 1, ar: 'الاثنين', en: 'Monday' },
  { value: 2, ar: 'الثلاثاء', en: 'Tuesday' },
  { value: 3, ar: 'الأربعاء', en: 'Wednesday' },
  { value: 4, ar: 'الخميس', en: 'Thursday' },
  { value: 5, ar: 'الجمعة', en: 'Friday' },
  { value: 6, ar: 'السبت', en: 'Saturday' },
];

export function AvailabilityEditor({
  locale,
  practices,
  initial,
}: {
  locale: Locale;
  practices: Practice[];
  initial: AvailabilityRow[];
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [rows, setRows] = useState(initial);
  const [organizationId, setOrganizationId] = useState(practices[0]?.organizationId ?? '');
  const [branchId, setBranchId] = useState(practices[0]?.lockedBranchId ?? practices[0]?.branches[0]?.id ?? '');
  const [dayOfWeek, setDayOfWeek] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [duration, setDuration] = useState(30);
  const [appointmentType, setAppointmentType] = useState('IN_PERSON');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const practice = practices.find((item) => item.organizationId === organizationId);
  const branches = practice?.branches ?? [];
  const byDay = useMemo(() => {
    const map = new Map<number, AvailabilityRow[]>();
    for (const row of rows) {
      map.set(row.dayOfWeek, [...(map.get(row.dayOfWeek) ?? []), row]);
    }
    return map;
  }, [rows]);

  function changeOrganization(nextId: string) {
    setOrganizationId(nextId);
    const next = practices.find((item) => item.organizationId === nextId);
    setBranchId(next?.lockedBranchId ?? next?.branches[0]?.id ?? '');
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch('/api/v1/doctor/availability', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationId,
          ...(branchId ? { branchId } : {}),
          dayOfWeek,
          startTime,
          endTime,
          slotDurationMinutes: duration,
          appointmentType,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ وقت العمل.' : 'Could not save availability.'));
      const created = body.data;
      setRows((current) => [
        ...current,
        {
          id: created.id,
          organizationId,
          organizationName: practice?.organizationName ?? '',
          branchId: created.branchId ?? null,
          branchName: branches.find((branch) => branch.id === created.branchId)?.name ?? practice?.organizationName ?? '',
          dayOfWeek: created.dayOfWeek,
          startTime: created.startTime,
          endTime: created.endTime,
          slotDurationMinutes: created.slotDurationMinutes,
          appointmentType: created.appointmentType,
        },
      ]);
      setSaved(ar ? 'تمت إضافة وقت العمل.' : 'Availability added.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ وقت العمل.' : 'Could not save availability.');
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(ar ? 'حذف وقت العمل هذا؟ لن يظهر للمرضى بعد الحذف.' : 'Delete this availability window? Patients will no longer see these slots.')) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/availability/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر الحذف.' : 'Could not delete.'));
      setRows((current) => current.filter((row) => row.id !== id));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحذف.' : 'Could not delete.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'موقع العمل' : 'Practice'}
          <select value={organizationId} onChange={(event) => changeOrganization(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
            {practices.map((item) => <option key={item.organizationId} value={item.organizationId}>{item.organizationName}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'الفرع' : 'Branch'}
          <select value={branchId} onChange={(event) => setBranchId(event.target.value)} disabled={Boolean(practice?.lockedBranchId)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-400">
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}{branch.city ? ` · ${branch.city}` : ''}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'اليوم' : 'Day'}
          <select value={dayOfWeek} onChange={(event) => setDayOfWeek(Number(event.target.value))} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
            {DAYS.map((day) => <option key={day.value} value={day.value}>{ar ? day.ar : day.en}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'من' : 'From'}
          <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400" />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'إلى' : 'To'}
          <input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400" />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'مدة الجلسة (دقيقة)' : 'Slot length (minutes)'}
          <select value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
            {[15, 20, 30, 45, 60].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'نوع الموعد' : 'Appointment type'}
          <select value={appointmentType} onChange={(event) => setAppointmentType(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
            <option value="IN_PERSON">{ar ? 'حضوري' : 'In person'}</option>
            <option value="TELEMEDICINE">{ar ? 'عن بعد' : 'Telemedicine'}</option>
          </select>
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={loading || !organizationId} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-60">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {ar ? 'إضافة وقت عمل' : 'Add availability'}
          </button>
        </div>
        {error ? <p className="lg:col-span-3 text-[10px] text-rose-600">{error}</p> : null}
        {saved ? <p className="lg:col-span-3 text-[10px] text-emerald-600">{saved}</p> : null}
      </form>

      {rows.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {DAYS.map((day) => {
            const items = byDay.get(day.value);
            if (!items?.length) return null;
            return (
              <section key={day.value} className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900"><Clock className="h-3.5 w-3.5 text-blue-500" />{ar ? day.ar : day.en}</h3>
                <div className="mt-2 space-y-2">
                  {items.map((row) => (
                    <div key={row.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold text-navy-900">{row.startTime} – {row.endTime}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[8px] text-slate-400">
                          <span className="inline-flex items-center gap-1"><Building2 className="h-2.5 w-2.5" />{row.organizationName}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-2.5 w-2.5" />{row.branchName}</span>
                          <span>{row.slotDurationMinutes} {ar ? 'د' : 'min'}</span>
                          {row.appointmentType === 'TELEMEDICINE' ? <span className="font-bold text-blue-500">{ar ? 'عن بعد' : 'Telemedicine'}</span> : null}
                        </p>
                      </div>
                      <button type="button" onClick={() => remove(row.id)} disabled={loading} className="grid h-7 w-7 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 disabled:opacity-50" aria-label={ar ? 'حذف' : 'Delete'}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[10px] text-slate-500">
          {ar ? 'لا أوقات عمل بعد. أضف أول وقت ليظهر الحجز للمرضى.' : 'No availability yet. Add your first window to open booking for patients.'}
        </p>
      )}
    </div>
  );
}
