'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function StaffInviteAcceptForm({
  locale,
  token,
  email,
  name,
  organizationName,
}: {
  locale: Locale;
  token: string;
  email: string;
  name: string;
  organizationName: string;
}) {
  const ar = locale === 'ar';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (password.length < 8) {
      setError(ar ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/v1/staff-invites/accept', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          body?.error?.message ||
            (ar ? 'تعذر تفعيل الدعوة. حاول مرة أخرى.' : 'Could not activate the invitation. Please try again.'),
        );
      }
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تفعيل الدعوة.' : 'Could not activate the invitation.');
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="mt-6 space-y-4 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-navy-900">{ar ? 'تم تفعيل عضويتك بنجاح' : 'Your membership is activated'}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {ar
              ? `يمكنك الآن تسجيل الدخول إلى ${organizationName} باستخدام ${email}.`
              : `You can now sign in to ${organizationName} using ${email}.`}
          </p>
        </div>
        <Link
          href="/login?next=/org"
          className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          {ar ? 'تسجيل الدخول الآن' : 'Sign in now'}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
        <p className="font-bold text-navy-900">{name}</p>
        <p className="mt-0.5 break-all" dir="ltr">{email}</p>
      </div>
      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      <label className="block">
        <span className="mb-1 block text-[11px] font-bold text-slate-600">{ar ? 'كلمة المرور الجديدة' : 'New password'}</span>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
          <input
            type={show ? 'text' : 'password'}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2.5 pe-10 ps-9 text-sm text-navy-900 outline-none transition focus:border-blue-400"
          />
          <button
            type="button"
            onClick={() => setShow((current) => !current)}
            aria-label={show ? (ar ? 'إخفاء كلمة المرور' : 'Hide password') : ar ? 'إظهار كلمة المرور' : 'Show password'}
            className="absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 end-3"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <span className="mt-1 block text-[10px] text-slate-400">
          {ar ? '8 أحرف على الأقل. استخدم كلمة مرور فريدة.' : 'At least 8 characters. Use a unique password.'}
        </span>
      </label>
      <label className="block">
        <span className="mb-1 block text-[11px] font-bold text-slate-600">{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</span>
        <input
          type={show ? 'text' : 'password'}
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-navy-900 outline-none transition focus:border-blue-400"
        />
      </label>
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
        {ar ? 'تفعيل العضوية' : 'Activate membership'}
      </button>
    </form>
  );
}
