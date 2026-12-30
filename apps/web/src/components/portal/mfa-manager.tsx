'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { cn } from '@nabd/ui-web';

type MfaFactorItem = {
  id: string;
  type: string;
  label: string | null;
  status: string;
  verifiedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
};

export function MfaManager({ locale }: { locale: 'ar' | 'en' }) {
  const ar = locale === 'ar';
  const [factors, setFactors] = useState<MfaFactorItem[]>([]);
  const [enrolled, setEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingSetup, setPendingSetup] = useState<{ factorId: string; secretBase32: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = useState('');

  const loadFactors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/mfa', { credentials: 'include' });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setFactors(body.data.factors ?? []);
        setEnrolled(Boolean(body.data.enrolled));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  async function startEnroll() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/auth/mfa', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'ENROLL', label: 'Authenticator App' }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Could not start MFA setup');
      setPendingSetup({
        factorId: body.data.factor.id,
        secretBase32: body.data.secretBase32,
        otpauthUrl: body.data.otpauthUrl,
      });
      await loadFactors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA enrollment error');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingSetup) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/auth/mfa', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'VERIFY', factorId: pendingSetup.factorId, code: code.trim() }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Invalid TOTP verification code');
      setPendingSetup(null);
      setCode('');
      setNotice(ar ? 'تم تفعيل وسيلة التحقق متعددة العوامل TOTP بنجاح.' : 'TOTP MFA factor verified and activated.');
      await loadFactors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function revokeFactor(factorId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/auth/mfa', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'REVOKE', factorId }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Could not revoke factor');
      setNotice(ar ? 'تم إلغاء وسيلة التحقق وتسجيل ذلك في سجل التدقيق.' : 'MFA factor revoked and audited.');
      await loadFactors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA revoke error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {enrolled ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <ShieldAlert className="h-4 w-4 text-amber-600" />}
          <span className="text-xs font-bold text-navy-900">
            {enrolled
              ? (ar ? 'التحقق متعدد العوامل TOTP مفعّل لحسابك' : 'TOTP multi-factor authentication is active on your account')
              : (ar ? 'التحقق متعدد العوامل غير مفعّل لحسابك بعد' : 'MFA (TOTP) is not yet active for your account')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void startEnroll()}
          disabled={busy}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-[11px] font-bold text-white hover:bg-navy-800 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
          {ar ? 'إعداد تطبيق مصادقة TOTP' : 'Enroll TOTP authenticator'}
        </button>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900">{error}</p> : null}
      {notice ? (
        <p role="status" className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5" /> {notice}
        </p>
      ) : null}

      {pendingSetup ? (
        <form onSubmit={(e) => void verifyCode(e)} className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-[11px]">
          <p className="font-bold text-navy-900">
            {ar ? 'أضف المفتاح التالي إلى تطبيق المصادقة (Google/Microsoft Authenticator) ثم أدخل الرمز السداسي:' : 'Add this secret to your authenticator app, then enter the 6-digit verification code:'}
          </p>
          <p className="break-all rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-xs font-bold text-navy-900" dir="ltr">
            {pendingSetup.secretBase32}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              required
              minLength={6}
              maxLength={6}
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              aria-label={ar ? 'رمز التحقق المؤقت' : '6-digit TOTP code'}
              className="h-9 w-36 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs outline-none focus:border-blue-500"
            />
            <button type="submit" disabled={busy} className="h-9 rounded-xl bg-emerald-700 px-4 text-[11px] font-bold text-white">
              {ar ? 'تأكيد وتفعيل' : 'Verify & activate'}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <p className="text-[11px] text-slate-500">{ar ? 'جاري فحص وسائل التحقق...' : 'Loading registered MFA factors...'}</p>
      ) : factors.length ? (
        <div className="space-y-2">
          {factors.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-[11px]">
              <div>
                <p className="font-bold text-navy-900">{f.label || f.type} · <span className="font-mono text-[10px]">{f.type}</span></p>
                <p className="text-[10px] text-slate-600">{f.verifiedAt ? `${ar ? 'مفعل:' : 'Verified:'} ${f.verifiedAt.slice(0, 10)}` : ar ? 'بانتظار التأكيد' : 'Pending verification'}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', f.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>
                  {f.status}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void revokeFactor(f.id)}
                  aria-label={ar ? 'إلغاء وسيلة التحقق' : 'Revoke factor'}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 px-2.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" /> {ar ? 'إلغاء' : 'Revoke'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-600">{ar ? 'لا توجد وسائل تحقق مسجلة لهذا الحساب حاليًا.' : 'No registered MFA factors for this account yet.'}</p>
      )}
    </div>
  );
}
