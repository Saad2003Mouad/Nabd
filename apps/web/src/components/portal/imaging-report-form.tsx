'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function ImagingReportForm({ locale, orderId }: { locale: Locale; orderId: string }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [findings, setFindings] = useState('');
  const [impression, setImpression] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(status: 'COLLECTED' | 'IN_PROGRESS' | 'COMPLETED') {
    setBusy(true); setError('');
    try {
      const hasReport = Boolean(findings.trim() || impression.trim());
      const response = await fetch(`/api/v1/org/imaging/${orderId}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status, ...(hasReport ? { findings: findings.trim(), impression: impression.trim() } : {}) }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ التقرير.' : 'Could not save report.'));
      router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : (ar ? 'تعذر حفظ التقرير.' : 'Could not save report.')); }
    finally { setBusy(false); }
  }

  return <div className="mt-3 rounded-xl bg-slate-50 p-3">
    <p className="mb-2 text-[9px] font-bold text-slate-600">{ar ? 'تقرير اختصاصي الأشعة' : 'Radiologist report'}</p>
    <div className="grid gap-2 md:grid-cols-2">
      <label className="grid gap-1 text-[9px] text-slate-500">{ar ? 'النتائج' : 'Findings'}<textarea value={findings} onChange={(e) => setFindings(e.target.value)} maxLength={8000} rows={3} className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-[10px] text-navy-900" /></label>
      <label className="grid gap-1 text-[9px] text-slate-500">{ar ? 'الانطباع' : 'Impression'}<textarea value={impression} onChange={(e) => setImpression(e.target.value)} maxLength={4000} rows={3} className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-[10px] text-navy-900" /></label>
    </div>
    <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy || (!findings.trim() && !impression.trim())} onClick={() => save('COMPLETED')} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-[9px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{ar ? 'حفظ التقرير وإكمال الطلب' : 'Save report and complete'}</button><button type="button" disabled={busy} onClick={() => save('IN_PROGRESS')} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-700 disabled:opacity-50">{ar ? 'قيد الإجراء' : 'In progress'}</button><button type="button" disabled={busy} onClick={() => save('COLLECTED')} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-700 disabled:opacity-50">{ar ? 'تم التصوير' : 'Image acquired'}</button></div>
    {error ? <p role="alert" className="mt-2 text-[9px] text-rose-700">{error}</p> : null}
  </div>;
}
