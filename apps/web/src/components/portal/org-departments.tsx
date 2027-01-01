'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Check, Layers, Loader2, Pencil, Plus, Power, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type DepartmentRow = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  branchId: string | null;
  branchName: string | null;
  serviceCount: number;
};

export type BranchOption = { id: string; name: string; city: string | null };

type DepartmentForm = { name: string; code: string; branchId: string; description: string };

export function OrgDepartments({
  locale,
  initial,
  branches,
  canWrite,
}: {
  locale: Locale;
  initial: DepartmentRow[];
  branches: BranchOption[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState<DepartmentForm>({ name: '', code: '', branchId: '', description: '' });
  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState<DepartmentForm>({ name: '', code: '', branchId: '', description: '' });

  function branchName(branchId: string | null) {
    if (!branchId) return null;
    return branches.find((branch) => branch.id === branchId)?.name ?? null;
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/org/departments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          description: form.description.trim() || undefined,
          ...(form.branchId ? { branchId: form.branchId } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء القسم.' : 'Could not create the department.'));
      const created = body.data;
      setRows((current) => [
        ...current,
        {
          id: created.id,
          name: created.name,
          code: created.code,
          description: created.description ?? null,
          isActive: created.isActive ?? true,
          branchId: created.branchId ?? null,
          branchName: branchName(created.branchId ?? null),
          serviceCount: 0,
        },
      ]);
      setOpen(false);
      setForm({ name: '', code: '', branchId: '', description: '' });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء القسم.' : 'Could not create the department.');
    } finally {
      setLoading(false);
    }
  }

  function startEdit(row: DepartmentRow) {
    setEditingId(row.id);
    setEditForm({
      name: row.name,
      code: row.code,
      branchId: row.branchId ?? '',
      description: row.description ?? '',
    });
    setError('');
  }

  async function saveEdit(event: React.FormEvent, row: DepartmentRow) {
    event.preventDefault();
    setBusyId(row.id);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/departments/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name.trim(),
          description: editForm.description.trim(),
          branchId: editForm.branchId || null,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث القسم.' : 'Could not update the department.'));
      setRows((current) =>
        current.map((item) =>
          item.id === row.id
            ? {
                ...item,
                name: body.data.name,
                description: body.data.description ?? null,
                branchId: body.data.branchId ?? null,
                branchName: branchName(body.data.branchId ?? null),
              }
            : item,
        ),
      );
      setEditingId('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث القسم.' : 'Could not update the department.');
    } finally {
      setBusyId('');
    }
  }

  async function toggleActive(row: DepartmentRow) {
    if (row.isActive && !window.confirm(ar ? 'إيقاف القسم؟ لن يظهر في اختيارات الخدمات الجديدة، وتبقى خدماته مرتبطة به.' : 'Deactivate this department? It will not appear for new services, while existing services keep their link. Deactivate anyway?')) return;
    setBusyId(row.id);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/departments/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث حالة القسم.' : 'Could not update the department status.'));
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, isActive: body.data.isActive } : item)));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث حالة القسم.' : 'Could not update the department status.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">
          {ar
            ? `${rows.filter((row) => row.isActive).length} نشط من ${rows.length} قسمًا`
            : `${rows.filter((row) => row.isActive).length} active of ${rows.length} department(s)`}
        </p>
        {canWrite ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> {ar ? 'قسم جديد' : 'New department'}
          </button>
        ) : null}
      </div>

      {open && canWrite ? (
        <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'اسم القسم' : 'Department name'}
            <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={ar ? 'الباطنة' : 'Internal medicine'} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الكود' : 'Code'}
            <input required dir="ltr" maxLength={12} pattern="[A-Za-z0-9-]+" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="IM" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الفرع (اختياري)' : 'Branch (optional)'}
            <select value={form.branchId} onChange={(event) => setForm({ ...form, branchId: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
              <option value="">{ar ? 'على مستوى المؤسسة' : 'Organization-wide'}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name}{branch.city ? ` · ${branch.city}` : ''}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'وصف (اختياري)' : 'Description (optional)'}
            <input maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={loading} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[10px] font-bold text-white disabled:opacity-60">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {ar ? 'إضافة القسم' : 'Create department'}
            </button>
          </div>
        </form>
      ) : null}

      {rows.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <article key={row.id} className={cn('rounded-2xl border bg-white p-4', row.isActive ? 'border-slate-200' : 'border-slate-100 opacity-75')}>
              {editingId === row.id ? (
                <form onSubmit={(event) => void saveEdit(event, row)} className="grid gap-2.5">
                  <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                    {ar ? 'اسم القسم' : 'Department name'}
                    <input required maxLength={120} value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
                  </label>
                  <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                    {ar ? 'الفرع' : 'Branch'}
                    <select value={editForm.branchId} onChange={(event) => setEditForm({ ...editForm, branchId: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
                      <option value="">{ar ? 'على مستوى المؤسسة' : 'Organization-wide'}</option>
                      {branches.map((branch) => (
                        <option key={branch.id} value={branch.id}>{branch.name}{branch.city ? ` · ${branch.city}` : ''}</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                    {ar ? 'وصف (اختياري)' : 'Description (optional)'}
                    <input maxLength={500} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="submit" disabled={busyId === row.id} className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[9px] font-bold text-white disabled:opacity-50">
                      {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                      {ar ? 'حفظ التعديل' : 'Save changes'}
                    </button>
                    <button type="button" onClick={() => setEditingId('')} disabled={busyId === row.id} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-[9px] font-bold text-slate-600 disabled:opacity-50">
                      <X className="h-3 w-3" /> {ar ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-[12px] font-extrabold text-navy-900">{row.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] text-slate-400">
                        <span className="font-mono">{row.code}</span>
                        {row.branchName ? (
                          <span className="inline-flex items-center gap-1">· <Building2 className="h-2.5 w-2.5" />{row.branchName}</span>
                        ) : (
                          <span>· {ar ? 'كل الفروع' : 'All branches'}</span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700">
                        {row.serviceCount} {ar ? 'خدمة' : row.serviceCount === 1 ? 'service' : 'services'}
                      </span>
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                        {row.isActive ? (ar ? 'نشط' : 'Active') : ar ? 'موقوف' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  {row.description ? <p className="mt-2 line-clamp-2 text-[9px] leading-5 text-slate-500">{row.description}</p> : null}
                  {canWrite ? (
                    <div className="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2">
                      <button type="button" onClick={() => startEdit(row)} disabled={busyId === row.id} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-50">
                        <Pencil className="h-3 w-3" /> {ar ? 'تعديل' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleActive(row)}
                        disabled={busyId === row.id}
                        className={cn(
                          'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[9px] font-bold disabled:opacity-50',
                          row.isActive ? 'border-rose-200 text-rose-600 hover:bg-rose-50' : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                        )}
                      >
                        {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Power className="h-3 w-3" />}
                        {row.isActive ? (ar ? 'إيقاف' : 'Deactivate') : ar ? 'تفعيل' : 'Activate'}
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">
          {ar ? 'لا أقسام بعد. أضف أول قسم لتنظيم الخدمات.' : 'No departments yet. Add the first one to organize services.'}
        </p>
      )}
      <p className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400">
        <Layers className="h-3 w-3" />
        {ar ? 'تُربط الخدمات بالأقسام من صفحة الخدمات.' : 'Services are linked to departments from the Services page.'}
      </p>
    </div>
  );
}
