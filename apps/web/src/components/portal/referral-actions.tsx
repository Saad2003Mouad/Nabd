'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Send, Trash2, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

function useReferralAction(locale: Locale) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send(url: string, method: 'PATCH' | 'PUT' | 'DELETE', action: string, responseNote?: string, organizationId?: string) {
    setBusy(true); setError('');
    try {
      const response = await fetch(url, {
        method, credentials: 'include', headers: { 'content-type': 'application/json', ...(organizationId ? { 'x-nabd-organization': organizationId } : {}) },
        body: JSON.stringify({ action, ...(responseNote ? { responseNote } : {}) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الإحالة.' : 'Could not update referral.'));
      router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : (ar ? 'تعذر تحديث الإحالة.' : 'Could not update referral.')); }
    finally { setBusy(false); }
  }
  return { ar, busy, error, send };
}

export function PatientReferralActions({ referralId, status, locale }: { referralId: string; status: string; locale: Locale }) {
  const { ar, busy, error, send } = useReferralAction(locale);
  const action = (name: string, label: string, Icon: typeof Check, style: string) => <button type="button" disabled={busy} onClick={() => void send(`/api/v1/referrals/${referralId}`, 'PATCH', name)} className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[9px] font-bold disabled:opacity-50 ${style}`}>{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Icon className="h-3 w-3" />}{label}</button>;
  return <div className="mt-3">
    {status === 'AWAITING_PATIENT' ? <div className="flex flex-wrap gap-2">{action('APPROVE', ar ? 'أوافق على إرسال الإحالة' : 'Approve sharing referral', Send, 'bg-emerald-700 text-white')}{action('DECLINE', ar ? 'رفض' : 'Decline', X, 'border border-slate-200 bg-white text-slate-700')}</div> : null}
    {status === 'SENT' || status === 'ACCEPTED' || status === 'COMPLETED' ? action('WITHDRAW', ar ? 'سحب الموافقة' : 'Withdraw consent', X, 'border border-rose-200 bg-white text-rose-700') : null}
    {error ? <p role="alert" className="mt-2 text-[9px] text-rose-700">{error}</p> : null}
  </div>;
}

export function OrganizationReferralActions({ referralId, organizationId, status, locale }: { referralId: string; organizationId: string; status: string; locale: Locale }) {
  const { ar, busy, error, send } = useReferralAction(locale);
  const [responseNote, setResponseNote] = useState('');
  return <div className="mt-3">
    {status === 'SENT' || status === 'ACCEPTED' ? <label className="mb-2 grid gap-1 text-[9px] font-bold text-slate-500">{ar ? 'رد أو ملاحظة للمريض والطبيب المُحيل (اختياري)' : 'Response note for patient and referring doctor (optional)'}<textarea value={responseNote} onChange={(event) => setResponseNote(event.target.value)} maxLength={2000} rows={2} className="min-w-0 rounded-lg border border-slate-200 p-2 text-[10px] font-normal" /></label> : null}
    <div className="flex flex-wrap gap-2">
      {status === 'SENT' ? <>
        <button type="button" disabled={busy} onClick={() => void send(`/api/v1/referrals/${referralId}`, 'PUT', 'ACCEPT', responseNote.trim() || undefined, organizationId)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-[9px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{ar ? 'قبول الإحالة' : 'Accept referral'}</button>
        <button type="button" disabled={busy} onClick={() => void send(`/api/v1/referrals/${referralId}`, 'PUT', 'DECLINE', responseNote.trim() || undefined, organizationId)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[9px] font-bold text-rose-700 disabled:opacity-50"><X className="h-3 w-3" />{ar ? 'تعذر الاستقبال' : 'Decline'}</button>
      </> : null}
      {status === 'ACCEPTED' ? <button type="button" disabled={busy} onClick={() => void send(`/api/v1/referrals/${referralId}`, 'PUT', 'COMPLETE', responseNote.trim() || undefined, organizationId)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-[9px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{ar ? 'تسجيل اكتمال المتابعة' : 'Mark follow-up complete'}</button> : null}
    </div>
    {error ? <p role="alert" className="mt-2 text-[9px] text-rose-700">{error}</p> : null}
  </div>;
}

export function DoctorReferralCancelButton({ referralId, locale }: { referralId: string; locale: Locale }) {
  const { ar, busy, error, send } = useReferralAction(locale);
  return <div>
    <button type="button" disabled={busy} onClick={() => void send(`/api/v1/referrals/${referralId}`, 'DELETE', 'CANCEL')} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-[8px] font-bold text-rose-700 disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}{ar ? 'إلغاء الطلب' : 'Cancel request'}</button>
    {error ? <p role="alert" className="mt-1 text-[8px] text-rose-700">{error}</p> : null}
  </div>;
}
