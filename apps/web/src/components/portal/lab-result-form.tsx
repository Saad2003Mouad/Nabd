'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function LabResultForm({ locale, orderId }: { locale: Locale; orderId: string }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [testName, setTestName] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');
  const [referenceRange, setReferenceRange] = useState('');
  const [flag, setFlag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(status: 'COLLECTED' | 'IN_PROGRESS' | 'COMPLETED') {
    setBusy(true); setError('');
    const hasEntry = Boolean(testName.trim());
    try {
      const response = await fetch(`/api/v1/org/labs/${orderId}`, {
        method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, ...(hasEntry ? { results: [{ testName: testName.trim(), value, unit, referenceRange, ...(flag ? { flag } : {}) }] } : {}) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ التحديث.' : 'Could not save update.'));
      router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : (ar ? 'تعذر حفظ التحديث.' : 'Could not save update.')); }
    finally { setBusy(false); }
  }

  return <div className="mt-3 rounded-xl bg-slate-50 p-3">
    <p className="mb-2 text-[9px] font-bold text-slate-600">{ar ? 'إضافة نتيجة' : 'Add a result'}</p>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <input value={testName} onChange={(e) => setTestName(e.target.value)} maxLength={120} placeholder={ar ? 'اسم الفحص *' : 'Test name *'} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
      <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={500} placeholder={ar ? 'النتيجة' : 'Result'} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
      <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={40} placeholder={ar ? 'الوحدة' : 'Unit'} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
      <input value={referenceRange} onChange={(e) => setReferenceRange(e.target.value)} maxLength={120} placeholder={ar ? 'المدى المرجعي' : 'Reference range'} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
      <select value={flag} onChange={(e) => setFlag(e.target.value)} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px]"><option value="">{ar ? 'التصنيف' : 'Flag'}</option><option value="NORMAL">{ar ? 'طبيعي' : 'Normal'}</option><option value="LOW">{ar ? 'منخفض' : 'Low'}</option><option value="HIGH">{ar ? 'مرتفع' : 'High'}</option><option value="ABNORMAL">{ar ? 'غير طبيعي' : 'Abnormal'}</option><option value="CRITICAL">{ar ? 'حرج' : 'Critical'}</option></select>
      <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-3">
        <button type="button" disabled={busy || !testName.trim()} onClick={() => save('COMPLETED')} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-[9px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{ar ? 'حفظ النتيجة وإكمال الطلب' : 'Save result and complete'}</button>
        <button type="button" disabled={busy} onClick={() => save('IN_PROGRESS')} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-700 disabled:opacity-50">{ar ? 'حفظ كقيد التنفيذ' : 'Save as in progress'}</button>
        <button type="button" disabled={busy} onClick={() => save('COLLECTED')} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-700 disabled:opacity-50">{ar ? 'تسجيل استلام العينة' : 'Mark sample collected'}</button>
      </div>
    </div>
    {error ? <p role="alert" className="mt-2 text-[9px] text-rose-700">{error}</p> : null}
  </div>;
}
