'use client';

import { useState } from 'react';
import { Loader2, CheckCircle2, Stethoscope } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const specialties = ['طب الأسرة', 'القلب', 'الأطفال', 'الباطنة', 'الجلدية', 'الصحة النفسية', 'النساء والولادة', 'الجراحة', 'طب العيون', 'العظام'];

export function DoctorApplyForm({ locale }: { locale: Locale }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    const form = new FormData(event.currentTarget);
    const payload = {
      fullName: form.get('fullName'),
      email: form.get('email'),
      phone: form.get('phone'),
      licenseNumber: form.get('licenseNumber'),
      licenseCountry: form.get('licenseCountry') || 'YE',
      yearsOfExperience: Number(form.get('yearsOfExperience') || 0),
      specialties: form.getAll('specialties'),
      bio: form.get('bio') || undefined,
    };
    try {
      const response = await fetch('/api/v1/public/applications/doctor', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || 'تعذر إرسال الطلب');
      setReference(body?.data?.reference ?? '');
      setState('done');
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'تعذر إرسال الطلب');
    }
  }

  if (state === 'done') {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50/60 p-10 text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <h3 className="mt-4 text-base font-bold text-navy-900">{locale === 'ar' ? 'تم استلام طلبك' : 'Application received'}</h3>
        <p className="mt-2 max-w-sm text-xs leading-6 text-slate-600">
          {locale === 'ar' ? 'أُرسل طلبك للمراجعة. احتفظ برقم الطلب للمتابعة.' : 'Your application was submitted for review. Keep the reference number for follow-up.'}
        </p>
        {reference && <p className="mt-4 rounded-xl bg-white px-4 py-2 font-mono text-sm font-bold tracking-wide text-navy-900 ring-1 ring-emerald-200" dir="ltr">{reference}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <Stethoscope className="h-4 w-4 text-blue-600" />
        <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'بيانات الطبيب' : 'Doctor details'}</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Input label={locale === 'ar' ? 'الاسم الكامل' : 'Full name'} name="fullName" required />
        <Input label={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'} name="email" type="email" required dir="ltr" />
        <Input label={locale === 'ar' ? 'رقم الهاتف' : 'Phone'} name="phone" required dir="ltr" />
        <Input label={locale === 'ar' ? 'رقم الترخيص' : 'License number'} name="licenseNumber" required />
        <Input label={locale === 'ar' ? 'بلد الترخيص' : 'License country'} name="licenseCountry" defaultValue="YE" />
        <Input label={locale === 'ar' ? 'سنوات الخبرة' : 'Years of experience'} name="yearsOfExperience" type="number" min={0} max={70} required />
        <div className="sm:col-span-2">
          <p className="text-[11px] font-semibold text-slate-600">{locale === 'ar' ? 'التخصصات (اختر واحدًا أو أكثر)' : 'Specialties (select one or more)'}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {specialties.map((specialty) => (
              <label key={specialty} className="cursor-pointer">
                <input type="checkbox" name="specialties" value={specialty} className="peer sr-only" />
                <span className="inline-flex rounded-full border border-slate-200 px-3 py-1.5 text-[10px] font-semibold text-slate-600 transition peer-checked:border-navy-800 peer-checked:bg-navy-800 peer-checked:text-white">
                  {specialty}
                </span>
              </label>
            ))}
          </div>
        </div>
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
          {locale === 'ar' ? 'نبذة مهنية' : 'Professional bio'}
          <textarea name="bio" rows={3} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal outline-none focus:border-blue-400" />
        </label>
      </div>
      <button type="submit" disabled={state === 'loading'} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60">
        {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
        {locale === 'ar' ? 'إرسال طلب الاعتماد' : 'Submit verification'}
      </button>
      {state === 'error' && <p className="mt-2 text-center text-[11px] text-red-600">{message}</p>}
    </form>
  );
}

function Input({ label, name, type = 'text', required, dir, defaultValue, min, max }: { label: string; name: string; type?: string; required?: boolean; dir?: 'ltr' | 'rtl'; defaultValue?: string; min?: number; max?: number }) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <input name={name} type={type} required={required} dir={dir} defaultValue={defaultValue} min={min} max={max} className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10" />
    </label>
  );
}
