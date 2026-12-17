'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle2, Clock, Clock4, Loader2, MapPin, Plus, Trash2 } from 'lucide-react';
import { cn } from '@nabd/ui-web';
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
  isApproved: boolean;
};

export type Practice = {
  key: string;
  organizationId: string;
  organizationName: string;
  branchId: string;
  branchName: string;
  branchCity: string | null;
  timeZone: string;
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
  const [rows] = useState(initial);
  const [practiceKey, setPracticeKey] = useState(practices[0]?.key ?? '');
  const [dayOfWeek, setDayOfWeek] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [duration, setDuration] = useState(30);
  const [appointmentType, setAppointmentType] = useState('IN_PERSON');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const practice = practices.find((item) => item.key === practiceKey);
  const byDay = useMemo(() => {
    const map = new Map<number, AvailabilityRow[]>();
    for (const row of rows) {
      map.set(row.dayOfWeek, [...(map.get(row.dayOfWeek) ?? []), row]);
    }
    return map;
  }, [rows]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!practice) {
      setError(ar ? 'اختر موقع عمل مرتبطًا بشكل نشط أولًا.' : 'Choose an active affiliated practice location first.');
      return;
    }
    setLoading(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch('/api/v1/doctor/availability', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationId: practice.organizationId,
          branchId: practice.branchId,
          dayOfWeek,
          startTime,
          endTime,
          slotDurationMinutes: duration,
          appointmentType,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ وقت العمل.' : 'Could not save availability.'));
      setSaved(
        ar
          ? 'تمت الإضافة. يظهر الوقت للحجز بعد اعتماد المؤسسة للجدول.'
          : 'Added. The window becomes bookable after organization approval.',
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ وقت العمل.' : 'Could not save availability.');
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    if (
      !window.confirm(
        ar
          ? 'حذف وقت العمل هذا؟ لن يظهر للحجز بعد الحذف.'
          : 'Delete this availability window? It will no longer be bookable.',
      )
    ) {
      return;
    }
    setLoading(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch(`/api/v1/doctor/availability/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر الحذف.' : 'Could not delete.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحذف.' : 'Could not delete.');
    } finally {
      setLoading(false);
    }
  }

  if (!practices.length) {
    return (
      <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/60 p-6 text-center">
        <Building2 className="mx-auto h-6 w-6 text-amber-500" />
        <p className="mt-2 text-xs font-bold text-navy-900">
          {ar ? 'لا يوجد موقع عمل نشط مرتبط بفرع محدد' : 'No active branch-specific practice location'}
        </p>
        <p className="mx-auto mt-1 max-w-md text-[10px] leading-5 text-slate-600">
          {ar
            ? 'لا يمكن إضافة أوقات عمل قبل أن تتم موافقة الطرفين على ارتباط بفرع محدد وتوثيق ترخيصك واعتماد المؤسسة. انتقل إلى صفحة مواقع العمل لإرسال طلب انضمام.'
            : 'You cannot add availability until a branch-specific affiliation has mutual consent, your licence is verified, and the organization is approved. Go to Practice locations to send a request.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
          {ar ? 'موقع العمل (مؤسسة + فرع)' : 'Practice location (organization + branch)'}
          <select
            value={practiceKey}
            onChange={(event) => setPracticeKey(event.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          >
            {practices.map((item) => (
              <option key={item.key} value={item.key}>
                {item.organizationName} · {item.branchName}{item.branchCity ? ` · ${item.branchCity}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'اليوم' : 'Day'}
          <select
            value={dayOfWeek}
            onChange={(event) => setDayOfWeek(Number(event.target.value))}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          >
            {DAYS.map((day) => (
              <option key={day.value} value={day.value}>{ar ? day.ar : day.en}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'من' : 'From'}
          <input
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'إلى' : 'To'}
          <input
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'مدة الجلسة (دقيقة)' : 'Slot length (minutes)'}
          <select
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          >
            {[15, 20, 30, 45, 60].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'نوع الموعد' : 'Appointment type'}
          <select
            value={appointmentType}
            onChange={(event) => setAppointmentType(event.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          >
            <option value="IN_PERSON">{ar ? 'حضوري' : 'In person'}</option>
            <option value="TELEMEDICINE">{ar ? 'عن بعد' : 'Telemedicine'}</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {ar ? 'إضافة وقت عمل' : 'Add availability'}
          </button>
        </div>
        <p className="text-[9px] leading-5 text-slate-400 sm:col-span-2 lg:col-span-3">
          {ar
            ? 'يُرفض أي وقت يتداخل مع جدول آخر لك في أي مؤسسة أو فرع. تُرسل الأوقات الجديدة كمسودة بانتظار اعتماد المؤسسة، ولا يمكن أن تتداخل مع إجازاتك.'
            : 'Any window overlapping another schedule at any organization or branch is rejected. New windows start pending organization approval and cannot overlap your leave.'}
        </p>
        {error ? <p role="alert" className="text-[10px] text-rose-600 lg:col-span-3">{error}</p> : null}
        {saved ? <p className="text-[10px] text-emerald-600 lg:col-span-3">{saved}</p> : null}
      </form>

      {rows.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {DAYS.map((day) => {
            const items = byDay.get(day.value);
            if (!items?.length) return null;
            return (
              <section key={day.value} className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900">
                  <Clock className="h-3.5 w-3.5 text-blue-500" />
                  {ar ? day.ar : day.en}
                </h3>
                <div className="mt-2 space-y-2">
                  {items.map((row) => (
                    <div key={row.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-navy-900">
                          <span>{row.startTime} – {row.endTime}</span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold',
                              row.isApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
                            )}
                          >
                            {row.isApproved ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Clock4 className="h-2.5 w-2.5" />}
                            {row.isApproved
                              ? ar ? 'معتمد من المؤسسة' : 'Organization approved'
                              : ar ? 'بانتظار اعتماد المؤسسة' : 'Pending organization approval'}
                          </span>
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[8px] text-slate-400">
                          <span className="inline-flex items-center gap-1"><Building2 className="h-2.5 w-2.5" />{row.organizationName}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-2.5 w-2.5" />{row.branchName}</span>
                          <span>{row.slotDurationMinutes} {ar ? 'د' : 'min'}</span>
                          {row.appointmentType === 'TELEMEDICINE' ? (
                            <span className="font-bold text-blue-500">{ar ? 'عن بعد' : 'Telemedicine'}</span>
                          ) : null}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void remove(row.id)}
                        disabled={loading}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 disabled:opacity-50"
                        aria-label={ar ? 'حذف' : 'Delete'}
                      >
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
          {ar
            ? 'لا أوقات عمل بعد. أضف أول وقت ثم اطلب من المؤسسة اعتماده ليظهر الحجز للمرضى.'
            : 'No availability yet. Add a window and ask the organization to approve it so patients can book.'}
        </p>
      )}
    </div>
  );
}
