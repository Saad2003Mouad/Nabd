'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Save } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type Branch = { id: string; name: string };

export function InventoryCreateForm({ locale, branches, currency }: { locale: Locale; branches: Branch[]; currency: string }) {
  const router = useRouter(); const ar = locale === 'ar';
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function submit(formData: FormData) {
    setBusy(true); setMessage('');
    const payload = {
      sku: String(formData.get('sku') || '').trim(), name: String(formData.get('name') || '').trim(), category: String(formData.get('category') || '').trim() || undefined,
      unit: String(formData.get('unit') || 'unit').trim(), branchId: String(formData.get('branchId') || '') || null,
      reorderLevel: Number(formData.get('reorderLevel') || 0), initialQuantity: Number(formData.get('initialQuantity') || 0),
      unitCost: String(formData.get('unitCost') || '') ? Number(formData.get('unitCost')) : undefined, expiresAt: String(formData.get('expiresAt') || '') || undefined,
    };
    try {
      const response = await fetch('/api/v1/org/inventory', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الصنف.' : 'Could not save item.'));
      (document.getElementById('inventory-create') as HTMLFormElement | null)?.reset();
      setMessage(ar ? 'تمت إضافة الصنف.' : 'Item added.'); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : (ar ? 'تعذر حفظ الصنف.' : 'Could not save item.')); }
    finally { setBusy(false); }
  }
  return <form id="inventory-create" action={submit} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
    <input name="sku" required maxLength={60} placeholder={ar ? 'رمز الصنف *' : 'Item code *'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" />
    <input name="name" required maxLength={140} placeholder={ar ? 'اسم الصنف *' : 'Item name *'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" />
    <input name="category" maxLength={80} placeholder={ar ? 'الفئة' : 'Category'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" />
    <select name="branchId" defaultValue="" className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px]"><option value="">{ar ? 'المؤسسة كلها' : 'All locations'}</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select>
    <div className="grid grid-cols-2 gap-2"><input name="initialQuantity" type="number" min="0" step="0.001" defaultValue="0" className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" aria-label={ar ? 'رصيد افتتاحي' : 'Opening quantity'} /><input name="unit" maxLength={24} defaultValue="unit" placeholder={ar ? 'الوحدة' : 'Unit'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" /></div>
    <input name="reorderLevel" type="number" min="0" step="0.001" defaultValue="0" placeholder={ar ? 'حد إعادة الطلب' : 'Reorder level'} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" />
    <div className="grid grid-cols-2 gap-2"><input name="unitCost" type="number" min="0" step="0.01" placeholder={ar ? `تكلفة الوحدة (${currency})` : `Unit cost (${currency})`} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2.5 text-[10px]" /><input name="expiresAt" type="date" className="h-10 min-w-0 rounded-lg border border-slate-200 px-2 text-[10px]" aria-label={ar ? 'تاريخ الانتهاء' : 'Expiry date'} /></div>
    <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-4"><button disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}{ar ? 'إضافة صنف' : 'Add item'}</button>{message ? <span role="status" className="text-[9px] text-slate-600">{message}</span> : null}</div>
  </form>;
}

export function StockMovementForm({ locale, itemId }: { locale: Locale; itemId: string }) {
  const router = useRouter(); const ar = locale === 'ar';
  const [type, setType] = useState('RECEIPT'); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function submit(formData: FormData) {
    const quantity = Number(formData.get('quantity') || 0); if (quantity <= 0) { setMessage(ar ? 'أدخل كمية أكبر من صفر.' : 'Enter a quantity greater than zero.'); return; }
    if ((type === 'ISSUE' || type === 'WASTE') && !window.confirm(ar ? 'تأكيد صرف/إتلاف هذه الكمية؟' : 'Confirm issuing or disposing of this quantity?')) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch(`/api/v1/org/inventory/${itemId}/movements`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, quantity, ...(type === 'ADJUSTMENT' ? { direction: String(formData.get('direction')) } : {}), note: String(formData.get('note') || '').trim() || undefined }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تسجيل الحركة.' : 'Could not record movement.'));
      (document.getElementById(`stock-${itemId}`) as HTMLFormElement | null)?.reset(); setMessage(ar ? 'تم تسجيل الحركة.' : 'Movement recorded.'); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : (ar ? 'تعذر تسجيل الحركة.' : 'Could not record movement.')); }
    finally { setBusy(false); }
  }
  return <form id={`stock-${itemId}`} action={submit} className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_140px_auto]">
    <select value={type} onChange={(event) => setType(event.target.value)} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[9px]"><option value="RECEIPT">{ar ? 'توريد' : 'Receive'}</option><option value="ISSUE">{ar ? 'صرف' : 'Issue'}</option><option value="WASTE">{ar ? 'إتلاف' : 'Waste'}</option><option value="ADJUSTMENT">{ar ? 'تسوية' : 'Adjustment'}</option></select>
    <input name="quantity" type="number" min="0.001" step="0.001" required placeholder={ar ? 'الكمية' : 'Quantity'} className="h-9 min-w-0 rounded-lg border border-slate-200 px-2 text-[9px]" />
    {type === 'ADJUSTMENT' ? <select name="direction" className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[9px]"><option value="INCREASE">{ar ? 'زيادة' : 'Increase'}</option><option value="DECREASE">{ar ? 'نقص' : 'Decrease'}</option></select> : <input name="note" maxLength={300} placeholder={ar ? 'ملاحظة (اختياري)' : 'Note (optional)'} className="h-9 min-w-0 rounded-lg border border-slate-200 px-2 text-[9px]" />}
    {type === 'ADJUSTMENT' ? <input name="note" maxLength={300} placeholder={ar ? 'ملاحظة (اختياري)' : 'Note (optional)'} className="h-9 min-w-0 rounded-lg border border-slate-200 px-2 text-[9px]" /> : null}
    <button disabled={busy} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 text-[9px] font-bold text-navy-800 disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}{ar ? 'تسجيل' : 'Record'}</button>
    {message ? <span role="status" className="text-[9px] text-slate-600 sm:col-span-4">{message}</span> : null}
  </form>;
}
