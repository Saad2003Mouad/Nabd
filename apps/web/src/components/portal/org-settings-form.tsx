'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';

export function OrgSettingsForm({
  locale,
  initial,
}: {
  locale: 'ar' | 'en';
  initial: {
    name: string;
    legalName: string;
    description: string;
    phone: string;
    email: string;
    website: string;
    city: string;
    timezone: string;
  };
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [values, setValues] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function set(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch('/api/v1/org/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          legalName: values.legalName.trim(),
          description: values.description.trim(),
          phone: values.phone.trim(),
          email: values.email.trim(),
          website: values.website.trim(),
          city: values.city.trim(),
          timezone: values.timezone.trim(),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الإعدادات.' : 'Could not save settings.'));
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الإعدادات.' : 'Could not save settings.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'اسم المؤسسة' : 'Organization name'}
        <input required maxLength={120} value={values.name} onChange={(event) => set('name', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'الاسم القانوني' : 'Legal name'}
        <input maxLength={160} value={values.legalName} onChange={(event) => set('legalName', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'الهاتف' : 'Phone'}
        <input dir="ltr" maxLength={30} value={values.phone} onChange={(event) => set('phone', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'البريد الرسمي' : 'Official email'}
        <input dir="ltr" type="email" maxLength={160} value={values.email} onChange={(event) => set('email', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'الموقع الإلكتروني' : 'Website'}
        <input dir="ltr" maxLength={200} value={values.website} onChange={(event) => set('website', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'المدينة' : 'City'}
        <input maxLength={80} value={values.city} onChange={(event) => set('city', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'المنطقة الزمنية' : 'Time zone'}
        <input dir="ltr" maxLength={60} value={values.timezone} onChange={(event) => set('timezone', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
        {ar ? 'نبذة عامة' : 'Public description'}
        <textarea rows={4} maxLength={1500} value={values.description} onChange={(event) => set('description', event.target.value)} className="resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] font-normal leading-6 text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      {error ? <p className="sm:col-span-2 text-[10px] text-rose-600">{error}</p> : null}
      {saved ? <p className="sm:col-span-2 text-[10px] text-emerald-600">{ar ? 'تم حفظ الإعدادات وتسجيلها في سجل التدقيق.' : 'Settings saved and written to the audit log.'}</p> : null}
      <div className="flex justify-end sm:col-span-2">
        <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-60">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {ar ? 'حفظ الإعدادات' : 'Save settings'}
        </button>
      </div>
    </form>
  );
}
