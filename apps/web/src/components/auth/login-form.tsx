'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function LoginForm({ locale, next }: { locale: Locale; next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ar = locale === 'ar';

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تسجيل الدخول.' : 'Could not sign in.'));

      const user = body?.data?.user;
      const redirectTo = body?.data?.redirectTo || next ||
        (user?.platformRole ? '/admin' : user?.doctorProfileId ? '/doctor' : user?.memberships?.length ? '/org' : '/patient');
      router.replace(redirectTo);
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      setError(message.includes('fetch') || message.includes('NetworkError') || message.includes('Failed')
        ? (ar ? 'تعذر الاتصال بخدمة الدخول. حاول مرة أخرى بعد قليل.' : 'Could not reach the sign-in service. Try again shortly.')
        : message || (ar ? 'تعذر تسجيل الدخول.' : 'Could not sign in.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[430px]">
      <div className="rounded-[28px] border border-line bg-white p-6 shadow-float sm:p-9">
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coral-100 text-coral-600"><ShieldCheck className="h-5 w-5" /></span>
          <p className="eyebrow mt-6">{ar ? 'مساحتك في نبض' : 'Your NABD account'}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{ar ? 'مرحبًا بعودتك.' : 'Welcome back.'}</h1>
          <p className="mt-2 text-sm leading-7 text-muted">{ar ? 'أدخل بيانات حسابك لمتابعة رحلتك.' : 'Sign in to continue to your account.'}</p>
        </div>

        <form onSubmit={onSubmit} className="mt-7 grid gap-5">
          <label className="grid gap-2 text-xs font-semibold text-ink">
            {ar ? 'البريد الإلكتروني' : 'Email address'}
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              dir="ltr"
              autoComplete="username"
              placeholder={ar ? 'name@example.com' : 'name@example.com'}
              className="h-12 rounded-xl border border-line bg-sand-50/70 px-3.5 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-coral-400 focus:bg-white focus:ring-4 focus:ring-coral-500/10"
            />
          </label>
          <label className="grid gap-2 text-xs font-semibold text-ink">
            {ar ? 'كلمة المرور' : 'Password'}
            <span className="relative">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                dir="ltr"
                autoComplete="current-password"
                className="h-12 w-full rounded-xl border border-line bg-sand-50/70 px-3.5 pe-11 text-sm font-normal text-ink outline-none transition focus:border-coral-400 focus:bg-white focus:ring-4 focus:ring-coral-500/10"
              />
              <button type="button" onClick={() => setShow((value) => !value)} className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink" aria-label={show ? (ar ? 'إخفاء كلمة المرور' : 'Hide password') : (ar ? 'إظهار كلمة المرور' : 'Show password')}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-6 text-red-700">{error}</p>}

          <button type="submit" disabled={loading} className="mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#162f35] px-5 text-sm font-bold text-white transition hover:bg-[#21464c] disabled:cursor-not-allowed disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {ar ? 'تسجيل الدخول' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-muted">
          {ar ? 'ليس لديك حساب مريض؟' : 'Need a patient account?'}{' '}
          <Link href="/join" className="font-bold text-coral-600 underline-offset-4 hover:underline">{ar ? 'أنشئ حسابًا' : 'Create one'}</Link>
        </p>
      </div>

      <p className="mt-5 flex items-center justify-center gap-2 text-[11px] text-muted"><ShieldCheck className="h-4 w-4 text-success" />{ar ? 'تُدار الجلسة برمز آمن عبر HttpOnly.' : 'Your session uses an HttpOnly token.'}</p>
    </div>
  );
}
