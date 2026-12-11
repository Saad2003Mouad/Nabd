'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, ShieldCheck, Stethoscope, User, Building2, LockKeyhole } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

const roles = [
  { key: 'patient', ar: 'مريض', en: 'Patient', icon: User, email: 'amal@nabd.demo' },
  { key: 'doctor', ar: 'طبيب', en: 'Doctor', icon: Stethoscope, email: 'sara@nabd.demo' },
  { key: 'organization', ar: 'مؤسسة', en: 'Organization', icon: Building2, email: 'owner@nabd.demo' },
  { key: 'admin', ar: 'إدارة', en: 'Admin', icon: LockKeyhole, email: 'admin@nabd.demo' },
];

export function LoginForm({ locale, initialRole }: { locale: Locale; initialRole?: string }) {
  const router = useRouter();
  const [role, setRole] = useState(initialRole && roles.some((item) => item.key === initialRole) ? initialRole : 'patient');
  const [email, setEmail] = useState(roles.find((item) => item.key === role)?.email ?? 'amal@nabd.demo');
  const [password, setPassword] = useState('NabdDemo!2026');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function pickRole(next: string) {
    setRole(next);
    setEmail(roles.find((item) => item.key === next)?.email ?? '');
    setError('');
    setNotice('');
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message || (locale === 'ar' ? 'بيانات الدخول غير صحيحة' : 'Invalid credentials'));
      }
      const redirectTo =
        body?.data?.redirectTo ||
        (body?.data?.user?.platformRole
          ? '/admin'
          : body?.data?.user?.doctorProfileId
            ? '/doctor'
            : body?.data?.user?.memberships?.length
              ? '/organization'
              : '/patient');
      router.push(redirectTo);
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Login failed';
      if (message.includes('fetch') || message.includes('NetworkError') || message.includes('Failed')) {
        setNotice(locale === 'ar' ? 'خدمة الدخول غير متصلة حاليًا. تأكد من تشغيل الـAPI.' : 'The auth service is offline. Make sure the API is running.');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-navy-900/5 sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-white">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-navy-900">{locale === 'ar' ? 'تسجيل الدخول إلى نبض' : 'Sign in to NABD'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'اختر نوع الحساب ثم أدخل بياناتك.' : 'Choose your account type, then enter your details.'}</p>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-1 rounded-xl bg-slate-50 p-1">
          {roles.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => pickRole(item.key)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] font-bold transition',
                role === item.key ? 'bg-white text-navy-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-400 hover:text-slate-600',
              )}
            >
              <item.icon className="h-4 w-4" />
              {locale === 'ar' ? item.ar : item.en}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-5 grid gap-3">
          <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
            {locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              dir="ltr"
              autoComplete="email"
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
            />
          </label>
          <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center justify-between">
              {locale === 'ar' ? 'كلمة المرور' : 'Password'}
              <Link href="/contact" className="text-[10px] font-semibold text-blue-600 hover:underline">{locale === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</Link>
            </span>
            <span className="relative">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                dir="ltr"
                autoComplete="current-password"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 pe-10 text-sm font-normal outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
              />
              <button type="button" onClick={() => setShow((value) => !value)} className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Show password">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-600">{error}</p>}
          {notice && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700">{notice}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {locale === 'ar' ? 'دخول' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-blue-50/70 p-3">
          <p className="text-[10px] font-bold text-blue-800">{locale === 'ar' ? 'حسابات تجريبية' : 'Demo accounts'}</p>
          <p className="mt-1 text-[10px] leading-5 text-blue-700/80">
            {locale === 'ar'
              ? 'كلمة المرور للجميع: NabdDemo!2026 — البيانات وهمية بالكامل.'
              : 'Password for all: NabdDemo!2026 — all data is fictional.'}
          </p>
        </div>

        <p className="mt-5 text-center text-[11px] text-slate-500">
          {locale === 'ar' ? 'ليس لديك حساب؟' : 'No account?'}{' '}
          <Link href="/join" className="font-bold text-navy-900 hover:text-blue-600">{locale === 'ar' ? 'أنشئ حساب مريض' : 'Create a patient account'}</Link>
        </p>
      </div>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        {locale === 'ar' ? 'جلسات مشفرة برمز HttpOnly وآمنة' : 'Secure HttpOnly sessions'}
      </p>
    </div>
  );
}
