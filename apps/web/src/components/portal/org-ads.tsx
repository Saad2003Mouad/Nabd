'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Eye, Loader2, Megaphone, MousePointerClick, PauseCircle, PlayCircle, Plus, Wallet } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { StatusBadge } from './ui';

export type AdRow = {
  id: string;
  name: string;
  status: string;
  budget: number;
  spent: number;
  currency: string;
  startsAtLabel: string;
  endsAtLabel: string;
  impressions: number;
  clicks: number;
  title: string | null;
  body: string | null;
  city: string | null;
};

export function OrgAds({ locale, initial }: { locale: Locale; initial: AdRow[] }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    budget: '100000',
    startsAt: '',
    endsAt: '',
    title: '',
    body: '',
    city: '',
  });

  const money = (value: number, currency: string) =>
    new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(value);

  async function toggle(row: AdRow) {
    setBusyId(row.id);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/ads/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الحملة.' : 'Could not update the campaign.'));
      const next = row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, status: next } : item)));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الحملة.' : 'Could not update the campaign.');
    } finally {
      setBusyId('');
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/org/ads', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          budget: Number(form.budget),
          startsAt: new Date(`${form.startsAt}T00:00:00`).toISOString(),
          endsAt: new Date(`${form.endsAt}T23:59:00`).toISOString(),
          title: form.title.trim(),
          body: form.body.trim() || undefined,
          city: form.city.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إرسال الحملة.' : 'Could not submit the campaign.'));
      setOpen(false);
      setForm({ name: '', budget: '100000', startsAt: '', endsAt: '', title: '', body: '', city: '' });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال الحملة.' : 'Could not submit the campaign.');
    } finally {
      setLoading(false);
    }
  }

  const totals = rows.reduce(
    (acc, row) => {
      acc.impressions += row.impressions;
      acc.clicks += row.clicks;
      if (row.status === 'ACTIVE') acc.active += 1;
      acc.spent += row.spent;
      return acc;
    },
    { impressions: 0, clicks: 0, active: 0, spent: 0 },
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: ar ? 'حملات نشطة' : 'Active campaigns', value: String(totals.active), icon: Megaphone, tone: 'bg-blue-50 text-blue-600' },
          { label: ar ? 'مشاهدات' : 'Impressions', value: totals.impressions.toLocaleString('en-US'), icon: Eye, tone: 'bg-slate-100 text-slate-600' },
          { label: ar ? 'نقرات' : 'Clicks', value: totals.clicks.toLocaleString('en-US'), icon: MousePointerClick, tone: 'bg-emerald-50 text-emerald-600' },
          { label: ar ? 'الإنفاق' : 'Spend', value: money(totals.spent, rows[0]?.currency ?? 'YER'), icon: Wallet, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${stat.tone}`}><stat.icon className="h-4 w-4" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl text-[9px] leading-5 text-slate-400">
          {ar
            ? 'كل حملة تُراجع من إدارة المنصة قبل النشر وتظهر بوسم «إعلان ممول». لا يمكن الترويج لخدمة غير معتمدة.'
            : 'Every campaign is reviewed by the platform team before publishing and appears with a “Sponsored” label. Unapproved services cannot be promoted.'}
        </p>
        <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white">
          <Plus className="h-3.5 w-3.5" /> {ar ? 'حملة جديدة' : 'New campaign'}
        </button>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      {open ? (
        <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'اسم الحملة' : 'Campaign name'}
            <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الميزانية' : 'Budget'}
            <input type="number" min={0} required value={form.budget} onChange={(event) => setForm({ ...form, budget: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المدينة (اختياري)' : 'City (optional)'}
            <input maxLength={80} value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'تبدأ' : 'Starts'}
            <input type="date" required value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'تنتهي' : 'Ends'}
            <input type="date" required value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'عنوان الإعلان' : 'Ad title'}
            <input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
            {ar ? 'نص الإعلان (اختياري)' : 'Ad body (optional)'}
            <input maxLength={500} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={loading} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {ar ? 'إرسال للمراجعة' : 'Submit for review'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => {
          const pct = row.budget > 0 ? Math.min(100, Math.round((row.spent / row.budget) * 100)) : 0;
          return (
            <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-navy-900"><Megaphone className="h-4 w-4 text-blue-500" />{row.name}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">{row.startsAtLabel} — {row.endsAtLabel}{row.city ? ` · ${row.city}` : ''}</p>
                </div>
                <StatusBadge status={row.status} locale={locale} />
              </div>

              {row.title ? (
                <div className="mt-3 rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold text-navy-900">{row.title}</p>
                  {row.body ? <p className="mt-0.5 line-clamp-2 text-[9px] leading-4 text-slate-500">{row.body}</p> : null}
                </div>
              ) : null}

              <div className="mt-3">
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-400">{money(row.spent, row.currency)} / {money(row.budget, row.currency)}</span>
                  <span className="font-bold text-navy-900">{pct}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={cn('h-full rounded-full', pct > 85 ? 'bg-rose-400' : 'bg-navy-800')} style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-[9px]">
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{ar ? 'مشاهدات' : 'Impressions'}</p><p className="mt-0.5 font-bold text-navy-900">{row.impressions.toLocaleString('en-US')}</p></div>
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{ar ? 'نقرات' : 'Clicks'}</p><p className="mt-0.5 font-bold text-navy-900">{row.clicks.toLocaleString('en-US')}</p></div>
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">CTR</p><p className="mt-0.5 font-bold text-emerald-600">{row.impressions ? ((row.clicks / row.impressions) * 100).toFixed(1) : '—'}%</p></div>
              </div>

              {row.status === 'ACTIVE' || row.status === 'PAUSED' ? (
                <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                  <button type="button" onClick={() => toggle(row)} disabled={busyId === row.id} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-50">
                    {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : row.status === 'ACTIVE' ? <PauseCircle className="h-3 w-3" /> : <PlayCircle className="h-3 w-3" />}
                    {row.status === 'ACTIVE' ? (ar ? 'إيقاف مؤقت' : 'Pause') : ar ? 'استئناف' : 'Resume'}
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {!rows.length ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">
          {ar ? 'لا حملات بعد. أرسل أول حملة لمراجعة المنصة.' : 'No campaigns yet. Submit your first campaign for platform review.'}
        </p>
      ) : null}

      <Link href="/for-organizations" className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600">
        {ar ? 'سياسة الإعلانات الطبية' : 'Medical advertising policy'} <ArrowRight className="h-3 w-3 rtl:rotate-180" />
      </Link>
    </div>
  );
}
