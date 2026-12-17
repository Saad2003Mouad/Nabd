'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarOff, Loader2, Plus, Trash2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type LeaveItem = {
  id: string;
  startAt: string;
  endAt: string;
  status: string;
  reason: string | null;
  organizationName: string | null;
  branchName: string | null;
};

type Practice = {
  key: string;
  organizationId: string;
  branchId: string;
  label: string;
};

export function DoctorLeaves({
  locale,
  leaves,
  practices,
}: {
  locale: Locale;
  leaves: LeaveItem[];
  practices: Practice[];
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [scope, setScope] = useState('GLOBAL');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (!startAt || !endAt) throw new Error(ar ? 'حدد بداية ونهاية الإجازة.' : 'Select start and end times.');
      const start = new Date(startAt);
      const end = new Date(endAt);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        throw new Error(ar ? 'وقت النهاية يجب أن يكون بعد البداية.' : 'End must be after start.');
      }
      if (end.getTime() <= Date.now()) {
        throw new Error(ar ? 'اختر فترة إجازة قادمة.' : 'Choose a future leave period.');
      }
      const practice = practices.find((item) => item.key === scope);
      const response = await fetch('/api/v1/doctor/leaves', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          startAt: start.toISOString(),
          endAt: end.toISOString(),
          ...(reason.trim() ? { reason: reason.trim() } : {}),
          ...(practice ? { organizationId: practice.organizationId, branchId: practice.branchId } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الإجازة.' : 'Could not save the leave.'));
      setStartAt('');
      setEndAt('');
      setReason('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الإجازة.' : 'Could not save the leave.');
    } finally {
      setLoading(false);
    }
  }

  async function cancel(id: string) {
    if (!window.confirm(ar ? 'إلغاء هذه الإجازة؟ ستعود الأوقات للظهور في الحجز.' : 'Cancel this leave? Slots will become bookable again.')) return;
    setBusyId(id);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/leaves/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إلغاء الإجازة.' : 'Could not cancel the leave.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إلغاء الإجازة.' : 'Could not cancel the leave.');
    } finally {
      setBusyId('');
    }
  }

  const formatPeriod = (item: LeaveItem) => {
    const formatter = new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      numberingSystem: 'latn',
    });
    return `${formatter.format(new Date(item.startAt))} ← ${formatter.format(new Date(item.endAt))}`;
  };

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'نطاق الإجازة' : 'Leave scope'}
          <select
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          >
            <option value="GLOBAL">{ar ? 'جميع مواقع العمل' : 'All practice locations'}</option>
            {practices.map((practice) => (
              <option key={practice.key} value={practice.key}>{practice.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'من' : 'From'}
          <input
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'إلى' : 'To'}
          <input
            type="datetime-local"
            value={endAt}
            onChange={(event) => setEndAt(event.target.value)}
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'السبب (اختياري)' : 'Reason (optional)'}
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            placeholder={ar ? 'إجازة سنوية / مؤتمر' : 'Annual leave / conference'}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400"
          />
        </label>
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[9px] leading-5 text-slate-400">
            {ar
              ? 'تُفسَّر الأوقات بتوقيتك المحلي ثم تُحفظ بتوقيت UTC. الإجازة تمنع أي حجز متعارض في النطاق المحدد.'
              : 'Times use your local time zone and are stored in UTC. Leave blocks any overlapping booking within the selected scope.'}
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {ar ? 'إضافة إجازة' : 'Add leave'}
          </button>
        </div>
      </form>

      {leaves.length ? (
        <div className="grid gap-2">
          {leaves.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.status === 'APPROVED' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'}`}>
                <CalendarOff className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-navy-900">{formatPeriod(item)}</p>
                <p className="mt-0.5 text-[9px] text-slate-500">
                  {item.organizationName
                    ? `${item.organizationName}${item.branchName ? ` · ${item.branchName}` : ''}`
                    : ar ? 'جميع مواقع العمل' : 'All practice locations'}
                  {item.reason ? ` · ${item.reason}` : ''}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${item.status === 'APPROVED' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                {item.status === 'APPROVED' ? (ar ? 'سارية' : 'Active') : ar ? 'ملغاة' : 'Cancelled'}
              </span>
              {item.status === 'APPROVED' ? (
                <button
                  type="button"
                  onClick={() => void cancel(item.id)}
                  disabled={busyId === item.id}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 disabled:opacity-50"
                  aria-label={ar ? 'إلغاء الإجازة' : 'Cancel leave'}
                >
                  {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[10px] text-slate-500">
          {ar ? 'لا إجازات مسجلة. أضف فترة إجازة لإيقاف الحجز خلالها في النطاق المحدد.' : 'No leave recorded. Add a period to block booking within its scope.'}
        </p>
      )}
    </div>
  );
}
