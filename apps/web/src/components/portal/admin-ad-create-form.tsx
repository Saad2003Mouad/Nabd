'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Loader2, Megaphone, Plus, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export type AdvertiserOption = {
  organizationId: string | null;
  doctorProfileId: string | null;
  label: string;
};

export function AdminAdCreateForm({
  locale,
  advertisers,
}: {
  locale: Locale;
  advertisers: AdvertiserOption[];
}) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    advertiser: '',
    budget: '',
    startsAt: '',
    endsAt: '',
    city: '',
    title: '',
    body: '',
    ctaUrl: '',
  });

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const selected = form.advertiser ? advertisers[Number(form.advertiser)] : null;
      const payload = {
        name: form.name.trim(),
        organizationId: selected?.organizationId ?? null,
        doctorProfileId: selected?.doctorProfileId ?? null,
        budget: form.budget.trim() === '' ? null : Number(form.budget),
        ...(form.startsAt ? { startsAt: `${form.startsAt}T00:00:00.000Z` } : {}),
        ...(form.endsAt ? { endsAt: `${form.endsAt}T23:59:59.000Z` } : {}),
        city: form.city.trim() || null,
        title: form.title.trim(),
        body: form.body.trim() || null,
        ctaUrl: form.ctaUrl.trim() || null,
      };
      const response = await fetch('/api/v1/admin/ads', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? (ar ? 'تعذر إنشاء الحملة.' : 'Could not create the campaign.'));
      }
      const id = body?.data?.campaign?.id as string | undefined;
      setForm({ name: '', advertiser: '', budget: '', startsAt: '', endsAt: '', city: '', title: '', body: '', ctaUrl: '' });
      setOpen(false);
      if (id) router.push(`/admin/ads/${id}`);
      else router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء الحملة.' : 'Could not create the campaign.');
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-navy-950 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
            <Megaphone className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-navy-950">{ar ? 'إنشاء حملة إعلانية' : 'Create an ad campaign'}</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {ar ? 'تُنشأ الحملة بانتظار المراجعة ثم تعتمدها من القائمة.' : 'Created as pending review, then approve it from the list.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen((value) => !value);
            setError('');
          }}
          aria-expanded={open}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white transition hover:bg-blue-700"
        >
          {open ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {open ? (ar ? 'إغلاق' : 'Close') : ar ? 'حملة جديدة' : 'New campaign'}
        </button>
      </div>

      {open ? (
        <form onSubmit={submit} className="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5">
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'اسم الحملة' : 'Campaign name'}
            <input required minLength={3} maxLength={120} value={form.name} onChange={(e) => setField('name', e.target.value)} className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'الجهة المعلنة (اختياري)' : 'Advertiser (optional)'}
            <select value={form.advertiser} onChange={(e) => setField('advertiser', e.target.value)} className={inputClass}>
              <option value="">{ar ? 'حملة تابعة للمنصة' : 'Platform campaign'}</option>
              {advertisers.map((option, index) => (
                <option key={`${option.label}-${index}`} value={String(index)}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'عنوان الإعلان' : 'Ad title'}
            <input required minLength={3} maxLength={120} value={form.title} onChange={(e) => setField('title', e.target.value)} className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'رابط الإجراء (CTA)' : 'Call-to-action URL'}
            <input dir="ltr" maxLength={500} value={form.ctaUrl} onChange={(e) => setField('ctaUrl', e.target.value)} placeholder="/doctors" className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500 sm:col-span-2">
            {ar ? 'نص الإعلان (اختياري)' : 'Ad body (optional)'}
            <textarea rows={2} maxLength={500} value={form.body} onChange={(e) => setField('body', e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs leading-6 text-navy-950 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'الميزانية (اختياري)' : 'Budget (optional)'}
            <input type="number" min={0} max={10000000} step="0.01" value={form.budget} onChange={(e) => setField('budget', e.target.value)} className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'المدينة المستهدفة (اختياري)' : 'Target city (optional)'}
            <input maxLength={80} value={form.city} onChange={(e) => setField('city', e.target.value)} className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'تاريخ البداية (اختياري)' : 'Start date (optional)'}
            <input type="date" value={form.startsAt} onChange={(e) => setField('startsAt', e.target.value)} className={inputClass} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-500">
            {ar ? 'تاريخ النهاية (اختياري)' : 'End date (optional)'}
            <input type="date" value={form.endsAt} onChange={(e) => setField('endsAt', e.target.value)} className={inputClass} />
          </label>
          {error ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:col-span-2">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
            <p className="text-[11px] leading-5 text-slate-500">
              {ar
                ? 'لا تُستخدم بيانات صحية للاستهداف. تُسجّل كل عملية إنشاء واعتماد في سجل التدقيق.'
                : 'Health data is never used for targeting. Every create and approval is written to the audit log.'}
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {ar ? 'إنشاء الحملة' : 'Create campaign'}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
