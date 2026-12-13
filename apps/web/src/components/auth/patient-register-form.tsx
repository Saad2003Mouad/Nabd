'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, ShieldCheck, User } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function PatientRegisterForm({ locale }: { locale: Locale }) {
  const router = useRouter();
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
      setMessage(locale === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    const payload = {
      firstName: form.get('firstName'),
      lastName: form.get('lastName'),
      email: form.get('email'),
      phone: form.get('phone'),
      password,
      locale,
    };
    try {
      const response = await fetch('/api/v1/auth/register/patient', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (locale === 'ar' ? 'تعذر إنشاء الحساب' : 'Could not create account'));
      setState('done');
      setTimeout(() => {
        router.push('/patient');
        router.refresh();
      }, 900);
    } catch (error) {
      setState('error');
      const text = error instanceof Error ? error.message : 'Error';
      setMessage(text.includes('fetch') || text.includes('Failed') ? (locale === 'ar' ? 'خدمة التسجيل غير متصلة. شغّل الـAPI أولًا.' : 'Registration service offline. Start the API first.') : text);
    }
  }

  if (state === 'done') {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 p-10 text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <h3 className="mt-4 text-base font-bold text-navy-900">{locale === 'ar' ? 'تم إنشاء حسابك' : 'Account created'}</h3>
        <p className="mt-1 text-xs text-slate-600">{locale === 'ar' ? 'جارٍ تحويلك إلى بوابة المريض…' : 'Taking you to the patient portal…'}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <User className="h-4 w-4 text-blue-600" />
        <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'حساب مريض جديد' : 'New patient account'}</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={locale === 'ar' ? 'الاسم الأول' : 'First name'} name="firstName" required />
        <Field label={locale === 'ar' ? 'اسم العائلة' : 'Last name'} name="lastName" required />
        <Field label={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'} name="email" type="email" required dir="ltr" />
        <Field label={locale === 'ar' ? 'رقم الهاتف' : 'Phone'} name="phone" required dir="ltr" placeholder="+967 7X XXX XXXX" />
        <Field label={locale === 'ar' ? 'كلمة المرور' : 'Password'} name="password" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
        <Field label={locale === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm password'} name="confirmPassword" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
      </div>
      <p className="mt-2 text-[10px] leading-5 text-slate-500">{locale === 'ar' ? '10 أحرف على الأقل، وتشمل حرفًا ورقمًا.' : 'At least 10 characters, including a letter and a number.'}</p>
      <label className="mt-3 flex items-start gap-2 text-[11px] leading-6 text-muted">
        <input type="checkbox" required className="mt-1 h-3.5 w-3.5 rounded border-slate-300" />
        {locale === 'ar' ? 'أوافق على شروط الاستخدام وسياسة الخصوصية.' : 'I agree to the Terms of Use and Privacy Policy.'}
      </label>
      <button type="submit" disabled={state === 'loading'} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60">
        {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
        {locale === 'ar' ? 'إنشاء الحساب' : 'Create account'}
      </button>
      {state === 'error' && message && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-center text-[11px] text-red-600">{message}</p>}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        {locale === 'ar' ? 'بياناتك مشفرة ومحمية' : 'Your data is encrypted and protected'}
      </p>
    </form>
  );
}

function Field({ label, name, type = 'text', required, dir, placeholder, minLength, autoComplete }: { label: string; name: string; type?: string; required?: boolean; dir?: 'ltr' | 'rtl'; placeholder?: string; minLength?: number; autoComplete?: string }) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <input name={name} type={type} required={required} dir={dir} placeholder={placeholder} minLength={minLength} autoComplete={autoComplete} className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none transition focus:border-coral-400 focus:ring-4 focus:ring-coral-500/10" />
    </label>
  );
}
