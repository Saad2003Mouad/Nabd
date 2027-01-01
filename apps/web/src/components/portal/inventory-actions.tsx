'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Plus, Power, Save, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type Branch = { id: string; name: string };

export type InventoryEditItem = {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  branchId: string | null;
  reorderLevel: number;
  unitCost: number | null;
  expiresAt: string | null;
  isActive: boolean;
};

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

export function InventoryEditPanel({
  locale,
  item,
  branches,
  currency,
}: {
  locale: Locale;
  item: InventoryEditItem;
  branches: Branch[];
  currency: string;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    name: item.name,
    category: item.category ?? '',
    unit: item.unit,
    branchId: item.branchId ?? '',
    reorderLevel: String(item.reorderLevel),
    unitCost: item.unitCost == null ? '' : String(item.unitCost),
    expiresAt: item.expiresAt ?? '',
  });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const reorderLevel = Number(form.reorderLevel);
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
      setMessage(ar ? 'أدخل حد إعادة طلب صحيحًا.' : 'Enter a valid reorder level.');
      return;
    }
    const unitCost = form.unitCost.trim() === '' ? null : Number(form.unitCost);
    if (unitCost !== null && (!Number.isFinite(unitCost) || unitCost < 0)) {
      setMessage(ar ? 'أدخل تكلفة وحدة صحيحة.' : 'Enter a valid unit cost.');
      return;
    }
    setBusy('save');
    setMessage('');
    try {
      const response = await fetch(`/api/v1/org/inventory/${item.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category.trim() || null,
          unit: form.unit.trim(),
          branchId: form.branchId || null,
          reorderLevel,
          unitCost,
          expiresAt: form.expiresAt || null,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تعديل الصنف.' : 'Could not update the item.'));
      setMessage(ar ? 'تم حفظ تعديلات الصنف.' : 'Item changes saved.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : ar ? 'تعذر تعديل الصنف.' : 'Could not update the item.');
    } finally {
      setBusy('');
    }
  }

  async function toggleActive() {
    if (
      item.isActive &&
      !window.confirm(
        ar
          ? 'إيقاف الصنف وأرشفته؟ سيبقى سجل حركاته محفوظًا ويمكنك إعادة تفعيله من هذه القائمة.'
          : 'Deactivate and archive this item? Its movement history is kept and you can reactivate it from this list.',
      )
    ) {
      return;
    }
    setBusy('toggle');
    setMessage('');
    try {
      const response = await fetch(`/api/v1/org/inventory/${item.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث حالة الصنف.' : 'Could not update the item status.'));
      setMessage(
        item.isActive
          ? ar
            ? 'تم إيقاف الصنف وأرشفته.'
            : 'Item deactivated and archived.'
          : ar
            ? 'تمت إعادة تفعيل الصنف.'
            : 'Item reactivated.',
      );
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : ar ? 'تعذر تحديث حالة الصنف.' : 'Could not update the item status.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1.5 text-[9px] font-bold text-navy-800"
      >
        <Pencil className="h-3 w-3 text-blue-600" />
        {open ? (ar ? 'إخفاء التعديل' : 'Hide edit') : ar ? 'تعديل بيانات الصنف' : 'Edit item details'}
      </button>
      {open ? (
        <form onSubmit={save} className="mt-2.5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'اسم الصنف' : 'Item name'}
            <input required maxLength={140} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'الفئة' : 'Category'}
            <input maxLength={80} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'الوحدة' : 'Unit'}
            <input required maxLength={24} value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'الفرع' : 'Location'}
            <select value={form.branchId} onChange={(event) => setForm({ ...form, branchId: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-navy-900">
              <option value="">{ar ? 'المؤسسة كلها' : 'All locations'}</option>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'حد إعادة الطلب' : 'Reorder level'}
            <input type="number" min={0} step="0.001" value={form.reorderLevel} onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? `تكلفة الوحدة (${currency})` : `Unit cost (${currency})`}
            <input type="number" min={0} step="0.01" value={form.unitCost} onChange={(event) => setForm({ ...form, unitCost: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-slate-500">
            {ar ? 'تاريخ الانتهاء' : 'Expiry date'}
            <input type="date" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900" />
          </label>
          <div className="flex flex-wrap items-end gap-1.5">
            <button type="submit" disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[9px] font-bold text-white disabled:opacity-50">
              {busy === 'save' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              {ar ? 'حفظ التعديل' : 'Save changes'}
            </button>
            <button type="button" onClick={() => setOpen(false)} disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-50">
              <X className="h-3 w-3" /> {ar ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
          <div className="sm:col-span-2 xl:col-span-4">
            <button
              type="button"
              onClick={() => void toggleActive()}
              disabled={Boolean(busy)}
              className={
                item.isActive
                  ? 'inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-[9px] font-bold text-rose-600 disabled:opacity-50'
                  : 'inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[9px] font-bold text-emerald-700 disabled:opacity-50'
              }
            >
              {busy === 'toggle' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Power className="h-3 w-3" />}
              {item.isActive ? (ar ? 'إيقاف الصنف وأرشفته' : 'Deactivate & archive item') : ar ? 'إعادة تفعيل الصنف' : 'Reactivate item'}
            </button>
          </div>
          {message ? <p role="status" className="text-[9px] text-slate-600 sm:col-span-2 xl:col-span-4">{message}</p> : null}
        </form>
      ) : null}
    </div>
  );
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
