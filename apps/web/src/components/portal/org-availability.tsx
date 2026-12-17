'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type OrgAvailabilityRow = {
  id: string;
  doctorProfileId: string;
  doctorName: string;
  verificationStatus: string;
  branchId: string | null;
  branchName: string;
  branchCity: string | null;
  branchActive: boolean;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  appointmentType: string;
  isApproved: boolean;
  approvedAt: string | null;
  affiliationActive: boolean;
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

export function OrgAvailability({
  locale,
  rows,
  canWrite,
}: {
  locale: Locale;
  rows: OrgAvailabilityRow[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const pending = rows.filter((row) => !row.isApproved);
  const approved = rows.filter((row) => row.isApproved);

  async function update(row: OrgAvailabilityRow, action: 'APPROVE' | 'REVOKE') {
    if (
      action === 'REVOKE' &&
      !window.confirm(
        ar
          ? 'إلغاء اعتماد هذا الوقت؟ سيتوقف الحجز الجديد خلاله فورًا.'
          : 'Revoke approval for this window? New bookings in it will stop immediately.',
      )
    ) {
      return;
    }
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/v1/org/availability/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الاعتماد.' : 'Could not update approval.'));
      setNotice(
        action === 'APPROVE'
          ? ar
            ? 'تم اعتماد الوقت. يظهر للحجز إذا كان الطبيب موثقًا ومرتبطًا بشكل نشط ولديه خدمات مصرح بها.'
            : 'Window approved. It becomes bookable when the doctor is verified, actively affiliated, and has authorized services.'
          : ar
            ? 'تم إلغاء اعتماد الوقت.'
            : 'Approval revoked.',
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الاعتماد.' : 'Could not update approval.');
    } finally {
      setBusyId('');
    }
  }

  function renderRow(row: OrgAvailabilityRow) {
    const busy = busyId === row.id;
    const day = DAYS.find((item) => item.value === row.dayOfWeek);
    const verified = row.verificationStatus === 'VERIFIED';
    const readyForApproval = verified && row.affiliationActive && row.branchActive;

    return (
      <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start gap-3">
          <span
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
              row.isApproved ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
            )}
          >
            <CalendarClock className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-navy-900">{row.doctorName}</p>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', verified ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800')}>
                {verified ? (ar ? 'ترخيص موثق' : 'Licence verified') : ar ? 'ترخيص قيد التوثيق' : 'Licence under review'}
              </span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[8px] font-bold',
                  row.isApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
                )}
              >
                {row.isApproved
                  ? ar
                    ? 'معتمد من المؤسسة'
                    : 'Organization approved'
                  : ar
                    ? 'بانتظار اعتماد المؤسسة'
                    : 'Pending organization approval'}
              </span>
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-navy-800">
                <Clock className="h-3 w-3 text-blue-500" />
                {day ? (ar ? day.ar : day.en) : row.dayOfWeek} · {row.startTime} – {row.endTime}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-400" />
                {row.branchName}
                {row.branchCity ? ` · ${row.branchCity}` : ''}
              </span>
              <span>{row.slotDurationMinutes} {ar ? 'دقيقة/جلسة' : 'min slots'}</span>
              {row.appointmentType === 'TELEMEDICINE' ? (
                <span className="font-bold text-blue-600">{ar ? 'عن بعد' : 'Telemedicine'}</span>
              ) : (
                <span>{ar ? 'حضوري' : 'In person'}</span>
              )}
            </p>
            {!row.isApproved && !readyForApproval ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[9px] leading-5 text-amber-900">
                <AlertTriangle className="mt-1 h-3 w-3 shrink-0" />
                <span>
                  {!verified
                    ? ar
                      ? 'ترخيص الطبيب لم يُوثَّق بعد من المنصة.'
                      : 'The doctor’s licence is not verified by the platform yet.'
                    : null}
                  {!row.affiliationActive
                    ? ar
                      ? ' لا يوجد ارتباط نشط لهذا الطبيب بهذا الفرع.'
                      : ' No active affiliation for this doctor at this branch.'
                    : null}
                  {!row.branchActive
                    ? ar
                      ? ' الفرع غير نشط.'
                      : ' The branch is inactive.'
                    : null}
                </span>
              </p>
            ) : null}
            {row.isApproved && !row.affiliationActive ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[9px] leading-5 text-rose-800">
                <AlertTriangle className="mt-1 h-3 w-3 shrink-0" />
                <span>
                  {ar
                    ? 'الطبيب لم يعد مرتبطًا بشكل نشط بهذا الفرع، لذلك لن يظهر هذا الوقت للحجز.'
                    : 'The doctor no longer has an active affiliation at this branch, so this window is not bookable.'}
                </span>
              </p>
            ) : null}
          </div>
        </div>

        {canWrite ? (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            {row.isApproved ? (
              <button
                type="button"
                onClick={() => void update(row, 'REVOKE')}
                disabled={busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                {ar ? 'إلغاء الاعتماد' : 'Revoke approval'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void update(row, 'APPROVE')}
                disabled={busy || !readyForApproval}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                {ar ? 'اعتماد الجدول' : 'Approve window'}
              </button>
            )}
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
      {notice ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] leading-5 text-emerald-800">{notice}</p> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[9px] text-slate-400">{ar ? 'إجمالي الأوقات النشطة' : 'Active windows'}</p>
          <p className="mt-1 text-xl font-extrabold text-navy-900">{rows.length}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-[9px] text-amber-700">{ar ? 'بانتظار الاعتماد' : 'Awaiting approval'}</p>
          <p className="mt-1 text-xl font-extrabold text-amber-900">{pending.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-[9px] text-emerald-700">{ar ? 'معتمدة من المؤسسة' : 'Approved by organization'}</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-900">{approved.length}</p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
          <Clock className="h-3.5 w-3.5 text-amber-600" />
          {ar ? `أوقات بانتظار الاعتماد (${pending.length})` : `Awaiting approval (${pending.length})`}
        </h2>
        {pending.length ? (
          <div className="space-y-2">{pending.map(renderRow)}</div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-[10px] text-slate-500">
            {ar ? 'لا أوقات بانتظار الاعتماد حاليًا.' : 'No windows awaiting approval right now.'}
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
          <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
          {ar ? `الأوقات المعتمدة (${approved.length})` : `Approved windows (${approved.length})`}
        </h2>
        {approved.length ? (
          <div className="space-y-2">{approved.map(renderRow)}</div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-[10px] text-slate-500">
            {ar
              ? 'لا أوقات معتمدة بعد. يضيف الطبيب المرتبط أوقاته من بوابة الطبيب ثم تعتمدونها هنا.'
              : 'No approved windows yet. Affiliated doctors add windows from the doctor portal, then you approve them here.'}
          </p>
        )}
      </section>

      <p className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400">
        <Building2 className="h-3 w-3" />
        {ar ? 'الأوقات معروضة بتوقيت فرع المؤسسة كما أدخلها الطبيب.' : 'Windows are shown in the branch time zone as entered by the doctor.'}
      </p>
    </div>
  );
}
