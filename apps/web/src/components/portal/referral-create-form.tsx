'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Send } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type Option = { id: string; label: string };

export function ReferralCreateForm({ locale, encounters, organizations }: { locale: Locale; encounters: Option[]; organizations: Option[] }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(formData: FormData) {
    setBusy(true); setError(''); setSuccess('');
    try {
      const response = await fetch('/api/v1/referrals', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sourceEncounterId: String(formData.get('encounterId') || ''),
          destinationOrganizationId: String(formData.get('destinationOrganizationId') || ''),
          specialty: String(formData.get('specialty') || '').trim(),
          reason: String(formData.get('reason') || '').trim(),
          clinicalQuestion: String(formData.get('clinicalQuestion') || '').trim() || undefined,
          priority: String(formData.get('priority') || 'ROUTINE'),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء الإحالة.' : 'Could not create referral.'));
      setSuccess(ar ? 'أُرسلت للمريض للموافقة. لن تظهر للجهة المستقبلة قبل موافقته.' : 'Sent to the patient for approval. The receiving organization cannot see it until approved.');
      router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : (ar ? 'تعذر إنشاء الإحالة.' : 'Could not create referral.')); }
    finally { setBusy(false); }
  }

  if (!encounters.length || !organizations.length) return <p className="text-[10px] leading-5 text-slate-500">{ar ? !encounters.length ? 'تحتاج إلى زيارة موقعة قبل إنشاء الإحالة.' : 'لا توجد مؤسسة أخرى معتمدة متاحة للإحالة الآن.' : !encounters.length ? 'A signed encounter is required before referring.' : 'No other approved organization is available for referral.'}</p>;

  return <form action={submit} className="grid gap-2 sm:grid-cols-2">
    <label className="grid gap-1 text-[9px] font-bold text-slate-600">{ar ? 'الزيارة السريرية الموقعة' : 'Signed clinical encounter'}
      <select name="encounterId" required className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]">{encounters.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
    </label>
    <label className="grid gap-1 text-[9px] font-bold text-slate-600">{ar ? 'الجهة المستقبلة' : 'Receiving organization'}
      <select name="destinationOrganizationId" required className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]">{organizations.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
    </label>
    <label className="grid gap-1 text-[9px] font-bold text-slate-600">{ar ? 'التخصص المطلوب' : 'Requested specialty'}
      <input name="specialty" required minLength={2} maxLength={100} placeholder={ar ? 'مثال: أمراض القلب' : 'e.g. Cardiology'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2 text-[10px]" />
    </label>
    <label className="grid gap-1 text-[9px] font-bold text-slate-600">{ar ? 'الأولوية' : 'Priority'}
      <select name="priority" className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-[10px]"><option value="ROUTINE">{ar ? 'اعتيادية' : 'Routine'}</option><option value="URGENT">{ar ? 'عاجلة' : 'Urgent'}</option></select>
    </label>
    <label className="grid gap-1 text-[9px] font-bold text-slate-600 sm:col-span-2">{ar ? 'سبب الإحالة' : 'Reason for referral'}
      <textarea name="reason" required minLength={3} maxLength={1000} rows={2} className="min-w-0 rounded-lg border border-slate-200 p-2 text-[10px]" />
    </label>
    <label className="grid gap-1 text-[9px] font-bold text-slate-600 sm:col-span-2">{ar ? 'السؤال السريري للجهة المستقبلة (اختياري)' : 'Clinical question for receiving team (optional)'}
      <textarea name="clinicalQuestion" maxLength={2000} rows={2} className="min-w-0 rounded-lg border border-slate-200 p-2 text-[10px]" />
    </label>
    <p className="text-[9px] leading-5 text-amber-800 sm:col-span-2">{ar ? 'لن تُشارك الزيارة المحددة أو ملخص الإحالة مع المؤسسة الأخرى حتى يوافق المريض صراحةً.' : 'The selected encounter and referral summary stay hidden from the other organization until the patient explicitly approves.'}</p>
    <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
      <button type="submit" disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[9px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}{ar ? 'إرسال طلب الموافقة للمريض' : 'Send consent request to patient'}</button>
      {error ? <span role="alert" className="text-[9px] text-rose-700">{error}</span> : null}
      {success ? <span role="status" className="text-[9px] text-emerald-700">{success}</span> : null}
    </div>
  </form>;
}
