'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';

export function DoctorProfileForm({
  locale,
  initial,
}: {
  locale: 'ar' | 'en';
  initial: {
    bio: string;
    yearsOfExperience: number;
    specialties: string[];
    languages: string[];
    licenseNumber: string;
    travelBufferMinutes: number;
  };
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [values, setValues] = useState({
    bio: initial.bio,
    yearsOfExperience: String(initial.yearsOfExperience),
    specialties: initial.specialties.join(', '),
    languages: initial.languages.join(', '),
    licenseNumber: initial.licenseNumber,
    travelBufferMinutes: String(initial.travelBufferMinutes),
  });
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
      const specialties = values.specialties.split(',').map((item) => item.trim()).filter(Boolean);
      const languages = values.languages.split(',').map((item) => item.trim()).filter(Boolean);
      if (!specialties.length) throw new Error(ar ? 'أضف تخصصًا واحدًا على الأقل.' : 'Add at least one specialty.');
      if (!languages.length) throw new Error(ar ? 'أضف لغة واحدة على الأقل.' : 'Add at least one language.');

      const response = await fetch('/api/v1/doctor/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          bio: values.bio.trim(),
          yearsOfExperience: Number(values.yearsOfExperience) || 0,
          specialties,
          languages,
          licenseNumber: values.licenseNumber.trim() || undefined,
          travelBufferMinutes: Math.max(0, Math.min(180, Number(values.travelBufferMinutes) || 0)),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الملف.' : 'Could not save the profile.'));
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الملف.' : 'Could not save the profile.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
        {ar ? 'نبذة مهنية' : 'Professional bio'}
        <textarea
          value={values.bio}
          onChange={(event) => set('bio', event.target.value)}
          rows={5}
          maxLength={3000}
          className="resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] font-normal leading-6 text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
        />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'سنوات الخبرة' : 'Years of experience'}
        <input type="number" min={0} max={70} value={values.yearsOfExperience} onChange={(event) => set('yearsOfExperience', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'رقم الترخيص' : 'Licence number'}
        <input dir="ltr" value={values.licenseNumber} onChange={(event) => set('licenseNumber', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'التخصصات (مفصولة بفاصلة)' : 'Specialties (comma separated)'}
        <input value={values.specialties} onChange={(event) => set('specialties', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'اللغات (مفصولة بفاصلة)' : 'Languages (comma separated)'}
        <input dir="ltr" value={values.languages} onChange={(event) => set('languages', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'فاصل الانتقال بين المواقع (دقيقة)' : 'Travel buffer between locations (minutes)'}
        <input type="number" min={0} max={180} value={values.travelBufferMinutes} onChange={(event) => set('travelBufferMinutes', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white" />
        <span className="text-[8px] font-normal leading-4 text-slate-400">
          {ar
            ? 'يُطبَّق بين المواعيد في مواقع مختلفة لمنع الحجز المتعارض مع الانتقال.'
            : 'Applied between appointments at different locations to prevent travel conflicts.'}
        </span>
      </label>
      {error ? <p className="sm:col-span-2 text-[10px] text-rose-600">{error}</p> : null}
      {saved ? <p className="sm:col-span-2 text-[10px] text-emerald-600">{ar ? 'تم حفظ الملف. سيظهر للعامة بعد التوثيق.' : 'Profile saved. It appears publicly after verification.'}</p> : null}
      <div className="flex justify-end sm:col-span-2">
        <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-60">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {ar ? 'حفظ الملف' : 'Save profile'}
        </button>
      </div>
    </form>
  );
}
