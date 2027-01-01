'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleSlash,
  Loader2,
  PauseCircle,
  PlayCircle,
  Save,
  Trash2,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type AdminAdFormValue = {
  id: string;
  name: string;
  status: string;
  budget: string;
  startsAt: string;
  endsAt: string;
  city: string;
  title: string;
  body: string;
  canDelete: boolean;
  canManage: boolean;
};

const statusLabels: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' },
  PENDING_REVIEW: { ar: 'بانتظار المراجعة', en: 'Pending review' },
  ACTIVE: { ar: 'نشطة', en: 'Active' },
  PAUSED: { ar: 'متوقفة', en: 'Paused' },
  REJECTED: { ar: 'مرفوضة', en: 'Rejected' },
  ENDED: { ar: 'منتهية', en: 'Ended' },
};

export function AdminAdForm({ locale, initial }: { locale: Locale; initial: AdminAdFormValue }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [form, setForm] = useState({
    name: initial.name,
    budget: initial.budget,
    startsAt: initial.startsAt,
    endsAt: initial.endsAt,
    city: initial.city,
    title: initial.title,
    body: initial.body,
  });
  const [status, setStatus] = useState(initial.status);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function request(method: 'PATCH' | 'DELETE', payload?: Record<string, unknown>) {
    const response = await fetch(`/api/v1/admin/ads/${initial.id}`, {
      method,
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error?.message || (ar ? 'تعذر تنفيذ العملية.' : 'Could not complete the action.'));
    }
    return body as { campaign?: { status?: string } } | null;
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy('save');
    setError('');
    setNotice('');
    try {
      await request('PATCH', {
        name: form.name.trim(),
        budget: form.budget.trim() === '' ? null : Number(form.budget),
        startsAt: form.startsAt ? `${form.startsAt}T00:00:00.000Z` : undefined,
        endsAt: form.endsAt ? `${form.endsAt}T23:59:59.000Z` : undefined,
        city: form.city.trim() || null,
        title: form.title.trim(),
        body: form.body.trim() || null,
      });
      setNotice(ar ? 'تم حفظ التغييرات.' : 'Changes saved.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحفظ.' : 'Could not save.');
    } finally {
      setBusy('');
    }
  }

  async function changeStatus(next: 'PENDING_REVIEW' | 'ACTIVE' | 'PAUSED' | 'REJECTED' | 'ENDED') {
    let note: string | undefined;
    if (next === 'REJECTED') {
      const input = window.prompt(ar ? 'سبب الرفض (مطلوب)' : 'Reason for rejection (required)', '');
      if (input === null) return;
      if (!input.trim()) {
        setError(ar ? 'سبب الرفض مطلوب.' : 'A rejection reason is required.');
        return;
      }
      note = input.trim();
    }
    if (next === 'ENDED' && !window.confirm(ar ? 'إنهاء الحملة نهائيًا؟ لن تعود قابلة للاستئناف.' : 'End the campaign permanently? It cannot be resumed.')) {
      return;
    }
    setBusy(next);
    setError('');
    setNotice('');
    try {
      await request('PATCH', { status: next, ...(note ? { note } : {}) });
      setStatus(next);
      setNotice(
        next === 'PENDING_REVIEW'
          ? ar ? 'أُرسلت الحملة للمراجعة.' : 'Campaign submitted for review.'
          : next === 'ACTIVE'
          ? ar ? 'تم اعتماد الحملة وتفعيلها.' : 'Campaign approved and active.'
          : next === 'PAUSED'
            ? ar ? 'تم إيقاف الحملة مؤقتًا.' : 'Campaign paused.'
            : next === 'REJECTED'
              ? ar ? 'تم رفض الحملة وتسجيل السبب.' : 'Campaign rejected with a reason.'
              : ar ? 'تم إنهاء الحملة.' : 'Campaign ended.',
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الحالة.' : 'Could not update the status.');
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    if (
      !window.confirm(
        ar
          ? 'حذف هذه الحملة نهائيًا؟ متاح فقط للمسودات أو المرفوضة التي بلا إنفاق أو ظهور أو نقرات.'
          : 'Permanently delete this campaign? Only drafts or rejected campaigns with no spend, impressions, or clicks can be deleted.',
      )
    ) {
      return;
    }
    setBusy('delete');
    setError('');
    try {
      await request('DELETE');
      router.push('/admin/ads');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحذف.' : 'Could not delete.');
      setBusy('');
    }
  }

  const label = statusLabels[status] ?? statusLabels.DRAFT;
  const statusTone =
    status === 'ACTIVE'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : status === 'PENDING_REVIEW'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : status === 'REJECTED'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-slate-200 bg-slate-100 text-slate-600';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full border px-2.5 py-1 text-[9px] font-bold', statusTone)}>{ar ? label.ar : label.en}</span>
          <span className="text-[9px] text-slate-400">
            {ar ? 'آخر تحديث للحالة:' : 'Current status:'} {ar ? label.ar : label.en}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {initial.canManage && status === 'DRAFT' && (
            <button type="button" onClick={() => changeStatus('PENDING_REVIEW')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[9px] font-bold text-amber-800 disabled:opacity-50">
              {busy === 'PENDING_REVIEW' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
              {ar ? 'إرسال للمراجعة' : 'Submit for review'}
            </button>
          )}
          {initial.canManage && status === 'PENDING_REVIEW' && (
            <>
              <button type="button" onClick={() => changeStatus('ACTIVE')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[9px] font-bold text-emerald-700 disabled:opacity-50">
                {busy === 'ACTIVE' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                {ar ? 'اعتماد وتفعيل' : 'Approve & activate'}
              </button>
              <button type="button" onClick={() => changeStatus('REJECTED')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[9px] font-bold text-rose-700 disabled:opacity-50">
                {busy === 'REJECTED' ? <Loader2 className="h-3 w-3 animate-spin" /> : <CircleSlash className="h-3 w-3" />}
                {ar ? 'رفض' : 'Reject'}
              </button>
            </>
          )}
          {initial.canManage && status === 'ACTIVE' && (
            <button type="button" onClick={() => changeStatus('PAUSED')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-700 disabled:opacity-50">
              {busy === 'PAUSED' ? <Loader2 className="h-3 w-3 animate-spin" /> : <PauseCircle className="h-3 w-3" />}
              {ar ? 'إيقاف مؤقت' : 'Pause'}
            </button>
          )}
          {initial.canManage && status === 'PAUSED' && (
            <button type="button" onClick={() => changeStatus('ACTIVE')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[9px] font-bold text-emerald-700 disabled:opacity-50">
              {busy === 'ACTIVE' ? <Loader2 className="h-3 w-3 animate-spin" /> : <PlayCircle className="h-3 w-3" />}
              {ar ? 'استئناف' : 'Resume'}
            </button>
          )}
          {initial.canManage && ['ACTIVE', 'PAUSED', 'PENDING_REVIEW'].includes(status) && (
            <button type="button" onClick={() => changeStatus('ENDED')} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-500 disabled:opacity-50">
              {busy === 'ENDED' ? <Loader2 className="h-3 w-3 animate-spin" /> : <CircleSlash className="h-3 w-3" />}
              {ar ? 'إنهاء' : 'End'}
            </button>
          )}
          {initial.canManage && initial.canDelete && (
            <button type="button" onClick={remove} disabled={Boolean(busy)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 text-[9px] font-bold text-rose-600 disabled:opacity-50">
              {busy === 'delete' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              {ar ? 'حذف' : 'Delete'}
            </button>
          )}
        </div>
      </div>

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] leading-5 text-rose-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] leading-5 text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {notice}
        </p>
      ) : null}

      <form onSubmit={save} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
          {ar ? 'اسم الحملة' : 'Campaign name'}
          <input
            required
            maxLength={120}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'الميزانية (اختياري)' : 'Budget (optional)'}
          <input
            type="number"
            min={0}
            max={10000000}
            step="0.01"
            value={form.budget}
            onChange={(event) => setForm({ ...form, budget: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'المدينة المستهدفة (اختياري)' : 'Target city (optional)'}
          <input
            maxLength={80}
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'تاريخ البداية' : 'Start date'}
          <input
            type="date"
            value={form.startsAt}
            onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500">
          {ar ? 'تاريخ النهاية' : 'End date'}
          <input
            type="date"
            value={form.endsAt}
            onChange={(event) => setForm({ ...form, endsAt: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
          {ar ? 'عنوان الإعلان' : 'Ad title'}
          <input
            required
            maxLength={120}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
          {ar ? 'نص الإعلان (اختياري)' : 'Ad body (optional)'}
          <textarea
            maxLength={500}
            rows={3}
            value={form.body}
            onChange={(event) => setForm({ ...form, body: event.target.value })}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-normal leading-5 text-navy-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
          <p className="max-w-md text-[8.5px] leading-4 text-slate-400">
            {ar
              ? 'لا تُستخدم بيانات صحية للاستهداف. تغيير المحتوى أو التواريخ يُسجَّل في سجل التدقيق مع هوية المشرف.'
              : 'Health data is never used for targeting. Content and date changes are written to the audit log with the admin identity.'}
          </p>
          <div className="flex items-center gap-2">
            <Link href="/admin/ads" className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600">
              {ar ? 'رجوع' : 'Back'}
            </Link>
            <button type="submit" disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-[9px] font-bold text-white disabled:opacity-50">
              {busy === 'save' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              {ar ? 'حفظ التغييرات' : 'Save changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
