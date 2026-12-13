'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type SessionUser = {
  platformRole?: string | null;
  doctorProfileId?: string | null;
  patientProfileId?: string | null;
  memberships?: Array<{ organizationId?: string | null }>;
};

function homeFor(user: SessionUser | undefined) {
  if (!user) return '/patient';
  if (user.platformRole) return '/admin';
  if (user.doctorProfileId) return '/doctor';
  if (user.patientProfileId) return '/patient';
  if (user.memberships?.some((membership) => membership.organizationId !== 'platform')) return '/org';
  return '/patient';
}

/**
 * Never let a stale `next` or `?role=` hint send an authenticated user to a
 * portal their account cannot open. An admin who followed a patient link used
 * to land on `/patient`, bounce through a guard, and finally reach `/admin`
 * after a slow double redirect. Keep deep links only inside the user's portal.
 */
function redirectFor(user: SessionUser | undefined, next?: string) {
  const home = homeFor(user);
  if (!next || !next.startsWith('/') || next.startsWith('//')) return home;
  return next === home || next.startsWith(`${home}/`) ? next : home;
}

export function LoginForm({ locale, next }: { locale: Locale; next?: string }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError(ar ? 'أدخل بريدًا إلكترونيًا صحيحًا.' : 'Enter a valid email address.');
      return;
    }
    if (!password) {
      setError(ar ? 'أدخل كلمة المرور.' : 'Enter your password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          body?.error?.message ||
            (response.status === 401
              ? ar
                ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
                : 'The email or password is incorrect.'
              : ar
                ? 'تعذر تسجيل الدخول.'
                : 'Could not sign in.'),
        );
      }

      const redirectTo = redirectFor(body?.data?.user as SessionUser | undefined, next);
      router.replace(redirectTo);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      setError(
        message.includes('fetch') || message.includes('NetworkError') || message.includes('Failed')
          ? ar
            ? 'تعذر الاتصال بخدمة الدخول. تحقق من اتصالك وحاول مرة أخرى.'
            : 'Could not reach the sign-in service. Check your connection and try again.'
          : message || (ar ? 'تعذر تسجيل الدخول.' : 'Could not sign in.'),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[440px]">
      <div className="relative overflow-hidden rounded-[30px] border border-white/80 bg-white/95 p-6 shadow-[0_30px_90px_-45px_rgba(16,44,69,0.55)] backdrop-blur sm:p-9">
        <div
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-coral-400/70 to-transparent"
          aria-hidden
        />

        <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-slate-400">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-3.5 w-3.5" />
          </span>
          {ar ? 'دخول آمن ومشفّر' : 'SECURE SIGN-IN'}
        </div>

        <h1 className="mt-5 text-[26px] font-semibold leading-[1.25] tracking-tight text-navy-900 sm:text-[30px]">
          {ar ? 'أهلًا بعودتك إلى نبض.' : 'Welcome back to NABD.'}
        </h1>
        <p className="mt-2.5 text-[13px] leading-7 text-slate-500">
          {ar
            ? 'سجّل الدخول لتصل مباشرة إلى مساحتك: مواعيدك، سجلك الصحي، أو مساحة عملك.'
            : 'Sign in to continue to your appointments, health record, or workspace.'}
        </p>

        <form onSubmit={onSubmit} className="mt-7 grid gap-4" noValidate>
          <div className="grid gap-2">
            <label htmlFor="login-email" className="text-[11px] font-bold text-navy-900">
              {ar ? 'البريد الإلكتروني' : 'Email address'}
            </label>
            <div className="group relative">
              <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition group-focus-within:text-coral-500" />
              <input
                id="login-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError('');
                }}
                required
                autoFocus
                dir="ltr"
                autoComplete="username"
                spellCheck={false}
                placeholder="name@example.com"
                aria-invalid={Boolean(error) || undefined}
                className="h-[50px] w-full rounded-2xl border border-sand-200 bg-sand-50/60 ps-10 pe-3.5 text-[13px] text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-coral-300 focus:bg-white focus:ring-4 focus:ring-coral-500/10"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="login-password" className="text-[11px] font-bold text-navy-900">
                {ar ? 'كلمة المرور' : 'Password'}
              </label>
              {capsLock ? (
                <span className="text-[9px] font-semibold text-amber-600">
                  {ar ? 'Caps Lock مفعّل' : 'Caps Lock is on'}
                </span>
              ) : null}
            </div>
            <div className="group relative">
              <LockKeyhole className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition group-focus-within:text-coral-500" />
              <input
                id="login-password"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError('');
                }}
                onKeyUp={(event) => setCapsLock(event.getModifierState('CapsLock'))}
                onKeyDown={(event) => setCapsLock(event.getModifierState('CapsLock'))}
                onBlur={() => setCapsLock(false)}
                required
                dir="ltr"
                autoComplete="current-password"
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? 'login-error' : undefined}
                placeholder={ar ? 'كلمة مرور حسابك' : 'Your account password'}
                className="h-[50px] w-full rounded-2xl border border-sand-200 bg-sand-50/60 ps-10 pe-12 text-[13px] text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-coral-300 focus:bg-white focus:ring-4 focus:ring-coral-500/10"
              />
              <button
                type="button"
                onClick={() => setShow((value) => !value)}
                className="absolute end-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl text-slate-400 transition hover:bg-sand-100 hover:text-navy-800"
                aria-label={show ? (ar ? 'إخفاء كلمة المرور' : 'Hide password') : ar ? 'إظهار كلمة المرور' : 'Show password'}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error ? (
            <div
              id="login-error"
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200/80 bg-red-50/80 px-3.5 py-3 text-[11px] leading-5 text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="group relative mt-1 inline-flex h-[50px] items-center justify-center gap-2 overflow-hidden rounded-2xl bg-navy-900 px-5 text-[13px] font-bold text-white shadow-[0_16px_35px_-18px_rgba(16,44,69,0.85)] transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span
              className="absolute inset-0 bg-gradient-to-l from-coral-500/0 via-coral-500/10 to-coral-500/0 opacity-0 transition group-hover:opacity-100"
              aria-hidden
            />
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? (ar ? 'جارٍ التحقق…' : 'Signing in…') : ar ? 'تسجيل الدخول' : 'Sign in'}</span>
            {!loading ? (
              ar ? (
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              ) : (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              )
            ) : null}
          </button>
        </form>

        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-sand-50 px-3.5 py-2.5 text-[9px] leading-5 text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          {ar
            ? 'تُدار الجلسة برمز HttpOnly، ولا تُحفظ كلمة المرور في المتصفح.'
            : 'Your session uses an HttpOnly token, and your password is never stored in the browser.'}
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-500">
          {ar ? 'ليس لديك حساب مريض؟' : 'Need a patient account?'}{' '}
          <Link href="/join" className="font-bold text-coral-600 underline-offset-4 hover:underline">
            {ar ? 'أنشئ حسابًا جديدًا' : 'Create one'}
          </Link>
        </p>
      </div>

      <p className="mt-5 text-center text-[9px] tracking-wide text-slate-400">
        {ar ? 'NABD | منصة الرعاية الصحية المتصلة' : 'NABD | Connected healthcare platform'}
      </p>
    </div>
  );
}
