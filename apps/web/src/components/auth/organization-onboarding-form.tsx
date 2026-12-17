'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const TYPES = [
  { value: 'CLINIC', ar: 'عيادة / مجمع عيادات', en: 'Clinic' },
  { value: 'HOSPITAL', ar: 'مستشفى', en: 'Hospital' },
  { value: 'MEDICAL_CENTER', ar: 'مركز طبي', en: 'Medical center' },
  { value: 'LABORATORY', ar: 'مختبر', en: 'Laboratory' },
  { value: 'IMAGING_CENTER', ar: 'مركز أشعة', en: 'Imaging center' },
  { value: 'REHAB_CENTER', ar: 'مركز تأهيل', en: 'Rehabilitation center' },
  { value: 'MENTAL_HEALTH_CENTER', ar: 'مركز صحة نفسية', en: 'Mental health center' },
  { value: 'PHARMACY', ar: 'صيدلية', en: 'Pharmacy' },
  { value: 'OTHER', ar: 'أخرى', en: 'Other' },
];

export function OrganizationOnboardingForm({ locale }: { locale: Locale }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') || '');
    const confirmPassword = String(form.get('confirmPassword') || '');
    if (password !== confirmPassword) {
      setState('error');
      setMessage(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    const payload = {
      name: String(form.get('name') || ''),
      legalName: String(form.get('legalName') || ''),
      type: String(form.get('type') || 'CLINIC'),
      countryCode: String(form.get('countryCode') || 'YE').toUpperCase(),
      city: String(form.get('city') || ''),
      address: String(form.get('address') || '').trim() || undefined,
      email: String(form.get('email') || ''),
      phone: String(form.get('phone') || ''),
      website: String(form.get('website') || '').trim() || undefined,
      description: String(form.get('description') || '').trim() || undefined,
      licenseNumber: String(form.get('licenseNumber') || ''),
      ownerName: String(form.get('ownerName') || ''),
      password,
      locale,
      documentsNote: String(form.get('documentsNote') || '').trim() || undefined,
    };
    try {
      const response = await fetch('/api/v1/public/onboarding/organization', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء حساب المؤسسة.' : 'Could not create the organization account.'));
      setState('done');
      setTimeout(() => {
        router.push('/org/verification');
        router.refresh();
      }, 900);
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : ar ? 'تعذر إنشاء حساب المؤسسة.' : 'Could not create the organization account.');
    }
  }

  if (state === 'done') {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 p-10 text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <h3 className="mt-4 text-base font-bold text-navy-900">{ar ? 'تم إنشاء حساب المؤسسة' : 'Organization account created'}</h3>
        <p className="mt-1 text-xs leading-6 text-slate-600">
          {ar
            ? 'المؤسسة قيد مراجعة الاعتماد. أكمل الفروع والأقسام والخدمات والأطباء ثم انشر الصفحة بعد الاعتماد.'
            : 'Your organization is under verification. Complete branches, departments, services, and doctors, then publish after approval.'}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <Building2 className="h-4 w-4 text-blue-600" />
        <p className="text-xs font-bold text-navy-900">{ar ? 'تسجيل مؤسسة صحية جديدة' : 'Register a healthcare organization'}</p>
        <span className="ms-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
          {ar ? 'حساب مالك + فرع رئيسي' : 'Owner account + main branch'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={ar ? 'اسم المؤسسة التجاري' : 'Organization name'} name="name" required />
        <Field label={ar ? 'الاسم القانوني' : 'Legal name'} name="legalName" required />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
          {ar ? 'نوع المؤسسة' : 'Organization type'}
          <select name="type" defaultValue="CLINIC" className={inputClass}>
            {TYPES.map((type) => (
              <option key={type.value} value={type.value}>{ar ? type.ar : type.en}</option>
            ))}
          </select>
        </label>
        <Field label={ar ? 'المدينة' : 'City'} name="city" required />
        <Field label={ar ? 'العنوان' : 'Address'} name="address" />
        <Field label={ar ? 'البريد الرسمي' : 'Official email'} name="email" type="email" required dir="ltr" />
        <Field label={ar ? 'رقم الهاتف' : 'Phone'} name="phone" required dir="ltr" placeholder="+967 7X XXX XXXX" />
        <Field label={ar ? 'الموقع الإلكتروني (اختياري)' : 'Website (optional)'} name="website" type="url" dir="ltr" placeholder="https://" />
        <Field label={ar ? 'رقم ترخيص وزارة الصحة' : 'Ministry of Health licence number'} name="licenseNumber" required dir="ltr" />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
          {ar ? 'بلد التسجيل' : 'Country code'}
          <input name="countryCode" defaultValue="YE" required dir="ltr" maxLength={2} className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
          {ar ? 'نبذة عن المؤسسة (اختياري)' : 'About the organization (optional)'}
          <textarea name="description" rows={3} maxLength={2000} className="resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal leading-6 outline-none focus:border-blue-400" />
        </label>
        <Field label={ar ? 'اسم المالك / المدير المسؤول' : 'Owner / responsible manager'} name="ownerName" required />
        <Field label={ar ? 'كلمة المرور' : 'Password'} name="password" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
        <Field label={ar ? 'تأكيد كلمة المرور' : 'Confirm password'} name="confirmPassword" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
          {ar ? 'ملاحظات المستندات (اختياري)' : 'Document notes (optional)'}
          <input name="documentsNote" maxLength={1000} placeholder={ar ? 'السجل التجاري والترخيص جاهزان للمراجعة' : 'Commercial registration and licence ready for review'} className={inputClass} />
        </label>
      </div>
      <p className="mt-2 text-[10px] leading-5 text-slate-500">
        {ar
          ? '10 أحرف على الأقل بكلمة المرور وتشمل حرفًا ورقمًا. يُنشأ فرع رئيسي تلقائيًا، وتبقى المؤسسة غير منشورة حتى اعتماد المنصة واستكمال الفروع والأقسام والخدمات والأطباء والجداول.'
          : 'Password needs 10+ characters with a letter and a number. A main branch is created automatically; the organization stays unpublished until platform approval and setup of branches, departments, services, doctors, and schedules.'}
      </p>
      <label className="mt-3 flex items-start gap-2 text-[11px] leading-6 text-muted">
        <input type="checkbox" required className="mt-1 h-3.5 w-3.5 rounded border-slate-300" />
        {ar ? 'أقر بصحة بيانات الترخيص وأوافق على شروط الاستخدام وسياسة الخصوصية.' : 'I confirm the licence details are accurate and accept the Terms of Use and Privacy Policy.'}
      </label>
      <button
        type="submit"
        disabled={state === 'loading'}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60"
      >
        {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
        {ar ? 'إنشاء حساب المؤسسة' : 'Create organization account'}
      </button>
      {state === 'error' && message ? (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-center text-[11px] text-red-600">{message}</p>
      ) : null}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        {ar ? 'اعتماد المؤسسة لا يعني اعتماد الأطباء تلقائيًا؛ كل طبيب يمر بمراجعة ترخيص مستقلة.' : 'Organization approval never auto-verifies doctors; each doctor has an independent licence review.'}
      </p>
    </form>
  );
}

const inputClass =
  'h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none transition focus:border-blue-400';

function Field({
  label,
  name,
  type = 'text',
  required,
  dir,
  placeholder,
  minLength,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  minLength?: number;
  autoComplete?: string;
}) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        dir={dir}
        placeholder={placeholder}
        minLength={minLength}
        autoComplete={autoComplete}
        className={inputClass}
      />
    </label>
  );
}
