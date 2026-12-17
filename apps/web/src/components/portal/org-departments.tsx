'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Layers, Loader2, Plus } from 'lucide-react';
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
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', code: '', branchId: '', description: '' });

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
      setOpen(false);
      setForm({ name: '', code: '', branchId: '', description: '' });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء القسم.' : 'Could not create the department.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">
          {ar ? `${initial.length} قسمًا مسجلًا` : `${initial.length} department(s) registered`}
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
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder={ar ? 'الباطنة' : 'Internal medicine'}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400"
            />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الكود' : 'Code'}
            <input
              required
              dir="ltr"
              maxLength={12}
              pattern="[A-Za-z0-9-]+"
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value })}
              placeholder="IM"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400"
            />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الفرع (اختياري)' : 'Branch (optional)'}
            <select
              value={form.branchId}
              onChange={(event) => setForm({ ...form, branchId: event.target.value })}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400"
            >
              <option value="">{ar ? 'على مستوى المؤسسة' : 'Organization-wide'}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}{branch.city ? ` · ${branch.city}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'وصف (اختياري)' : 'Description (optional)'}
            <input
              maxLength={500}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400"
            />
          </label>
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[10px] font-bold text-white disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {ar ? 'إضافة القسم' : 'Create department'}
            </button>
          </div>
        </form>
      ) : null}

      {initial.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {initial.map((row) => (
            <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-extrabold text-navy-900">{row.name}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">
                    <span className="font-mono">{row.code}</span>
                    {row.branchName ? (
                      <span className="inline-flex items-center gap-1"> · <Building2 className="h-2.5 w-2.5" />{row.branchName}</span>
                    ) : (
                      <span> · {ar ? 'كل الفروع' : 'All branches'}</span>
                    )}
                  </p>
                </div>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700">
                  {row.serviceCount} {ar ? 'خدمة' : row.serviceCount === 1 ? 'service' : 'services'}
                </span>
              </div>
              {row.description ? <p className="mt-2 line-clamp-2 text-[9px] leading-5 text-slate-500">{row.description}</p> : null}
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
