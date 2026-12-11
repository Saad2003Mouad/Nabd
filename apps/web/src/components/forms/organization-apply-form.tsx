'use client';

import { useState } from 'react';
import { Loader2, CheckCircle2, Building2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const types = [
  { value: 'CLINIC', ar: 'عيادة', en: 'Clinic' },
  { value: 'HOSPITAL', ar: 'مستشفى', en: 'Hospital' },
  { value: 'MEDICAL_CENTER', ar: 'مركز طبي', en: 'Medical center' },
  { value: 'LABORATORY', ar: 'مختبر', en: 'Laboratory' },
  { value: 'IMAGING_CENTER', ar: 'مركز أشعة', en: 'Imaging center' },
  { value: 'PHARMACY', ar: 'صيدلية', en: 'Pharmacy' },
  { value: 'REHAB_CENTER', ar: 'مركز تأهيل', en: 'Rehabilitation' },
  { value: 'MENTAL_HEALTH_CENTER', ar: 'مركز صحة نفسية', en: 'Mental health' },
  { value: 'OTHER', ar: 'أخرى', en: 'Other' },
];

export function OrganizationApplyForm({ locale }: { locale: Locale }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch('/api/v1/public/applications/organization', {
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
        <Building2 className="h-4 w-4 text-blue-600" />
        <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'بيانات المؤسسة' : 'Organization details'}</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={locale === 'ar' ? 'اسم المؤسسة' : 'Organization name'} name="name" required />
        <Field label={locale === 'ar' ? 'الاسم القانوني' : 'Legal name'} name="legalName" required />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
          {locale === 'ar' ? 'نوع المؤسسة' : 'Organization type'}
          <select name="type" required className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
            {types.map((type) => <option key={type.value} value={type.value}>{locale === 'ar' ? type.ar : type.en}</option>)}
          </select>
        </label>
        <Field label={locale === 'ar' ? 'المدينة' : 'City'} name="city" required />
        <Field label={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'} name="email" type="email" required />
        <Field label={locale === 'ar' ? 'رقم الهاتف' : 'Phone'} name="phone" required dir="ltr" />
        <Field label={locale === 'ar' ? 'رقم الترخيص' : 'License number'} name="licenseNumber" required />
        <Field label={locale === 'ar' ? 'الموقع الإلكتروني (اختياري)' : 'Website (optional)'} name="website" dir="ltr" />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
          {locale === 'ar' ? 'وصف مختصر' : 'Short description'}
          <textarea name="description" rows={3} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal outline-none focus:border-blue-400" />
        </label>
      </div>
      <button
        type="submit"
        disabled={state === 'loading'}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60"
      >
        {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
        {locale === 'ar' ? 'إرسال طلب الانضمام' : 'Submit application'}
      </button>
      {state === 'error' && <p className="mt-2 text-center text-[11px] text-red-600">{message}</p>}
      <p className="mt-2 text-center text-[10px] text-slate-400">
        {locale === 'ar' ? 'بالضغط، توافق على سياسة الخصوصية وشروط الاستخدام.' : 'By submitting, you agree to the privacy policy and terms.'}
      </p>
    </form>
  );
}

function Field({ label, name, type = 'text', required, dir }: { label: string; name: string; type?: string; required?: boolean; dir?: 'ltr' | 'rtl' }) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        dir={dir}
        className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
      />
    </label>
  );
}
