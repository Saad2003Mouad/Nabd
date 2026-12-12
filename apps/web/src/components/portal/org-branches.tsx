'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Check,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  X,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type BranchRow = {
  id: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  timezone: string;
  isPrimary: boolean;
  isActive: boolean;
  doctors: number;
  appointments: number;
  upcoming: number;
};

type FormState = {
  name: string;
  code: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  timezone: string;
};

const EMPTY: FormState = { name: '', code: '', address: '', city: '', phone: '', email: '', timezone: 'Asia/Aden' };

export function OrgBranches({ locale, initial }: { locale: Locale; initial: BranchRow[] }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [rows, setRows] = useState(initial);
  const [mode, setMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<BranchRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function openCreate() {
    setMode('create');
    setEditing(null);
    setForm({ ...EMPTY, timezone: rows[0]?.timezone ?? 'Asia/Aden' });
    setError('');
  }

  function openEdit(row: BranchRow) {
    setMode('edit');
    setEditing(row);
    setForm({
      name: row.name,
      code: row.code,
      address: row.address ?? '',
      city: row.city ?? '',
      phone: row.phone ?? '',
      email: row.email ?? '',
      timezone: row.timezone,
    });
    setError('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const common = {
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        timezone: form.timezone.trim() || undefined,
      };
      const response = await fetch(mode === 'edit' && editing ? `/api/v1/org/branches/${editing.id}` : '/api/v1/org/branches', {
        method: mode === 'edit' ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(mode === 'edit' ? common : { ...common, code: form.code.trim() }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الفرع.' : 'Could not save the branch.'));
      setMode(null);
      setEditing(null);
      setForm(EMPTY);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الفرع.' : 'Could not save the branch.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: BranchRow) {
    if (row.isActive && !window.confirm(ar ? 'إيقاف الفرع يخفيه عن الحجز. متابعة؟' : 'Deactivating hides this branch from booking. Continue?')) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/branches/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الفرع.' : 'Could not update the branch.'));
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, isActive: !item.isActive } : item)));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الفرع.' : 'Could not update the branch.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">
          {ar ? `${rows.filter((row) => row.isActive).length} فرع نشط من ${rows.length}` : `${rows.filter((row) => row.isActive).length} active of ${rows.length} branches`}
        </p>
        <button type="button" onClick={openCreate} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white">
          <Plus className="h-3.5 w-3.5" /> {ar ? 'فرع جديد' : 'New branch'}
        </button>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      {mode ? (
        <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
          <p className="text-[11px] font-extrabold text-navy-900 sm:col-span-2 lg:col-span-3">
            {mode === 'edit' ? (ar ? 'تعديل الفرع' : 'Edit branch') : ar ? 'فرع جديد' : 'New branch'}
          </p>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'اسم الفرع' : 'Branch name'}
            <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الكود' : 'Code'}
            <input dir="ltr" required maxLength={12} disabled={mode === 'edit'} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="HDD" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal uppercase text-navy-900 outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المدينة' : 'City'}
            <input maxLength={80} value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500 sm:col-span-2">
            {ar ? 'العنوان' : 'Address'}
            <input maxLength={300} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الهاتف' : 'Phone'}
            <input dir="ltr" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'البريد' : 'Email'}
            <input dir="ltr" type="email" maxLength={160} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المنطقة الزمنية' : 'Time zone'}
            <input dir="ltr" maxLength={60} value={form.timezone} onChange={(event) => setForm({ ...form, timezone: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[10px] font-bold text-white disabled:opacity-60">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {ar ? 'حفظ' : 'Save'}
            </button>
            <button type="button" onClick={() => setMode(null)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">
              <X className="h-3.5 w-3.5" /> {ar ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <article key={row.id} className={cn('rounded-2xl border bg-white p-4', row.isActive ? 'border-slate-200' : 'border-slate-100 opacity-70')}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <span className={cn('grid h-10 w-10 place-items-center rounded-xl', row.isActive ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400')}>
                  <Building2 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-extrabold text-navy-900">
                    {row.name}
                    {row.isPrimary ? <span className="rounded-full bg-navy-900 px-1.5 py-0.5 text-[7px] font-bold text-white">{ar ? 'رئيسي' : 'Primary'}</span> : null}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-400">
                    <MapPin className="h-3 w-3" />{row.address ?? '—'}{row.city ? ` · ${row.city}` : ''}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-400" dir="ltr">
                    <Phone className="h-3 w-3" />{row.phone ?? row.email ?? '—'}
                  </p>
                </div>
              </div>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                {row.isActive ? (ar ? 'نشط' : 'Active') : ar ? 'موقوف' : 'Inactive'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-[9px]">
              <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{ar ? 'الأطباء' : 'Doctors'}</p><p className="mt-0.5 text-[11px] font-extrabold text-navy-900">{row.doctors}</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{ar ? 'المواعيد' : 'Appointments'}</p><p className="mt-0.5 text-[11px] font-extrabold text-navy-900">{row.appointments}</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{ar ? 'قادمة' : 'Upcoming'}</p><p className="mt-0.5 text-[11px] font-extrabold text-navy-900">{row.upcoming}</p></div>
            </div>

            <p className="mt-2 flex items-center gap-1 text-[8px] text-slate-400"><Clock className="h-2.5 w-2.5" />{row.code} · {row.timezone}</p>

            <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
              <button type="button" onClick={() => openEdit(row)} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-50">
                <Pencil className="h-3 w-3" /> {ar ? 'تعديل' : 'Edit'}
              </button>
              <button type="button" onClick={() => toggle(row)} disabled={busy || row.isPrimary} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-40">
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Power className="h-3 w-3" />}
                {row.isActive ? (ar ? 'إيقاف' : 'Deactivate') : ar ? 'تفعيل' : 'Activate'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {!rows.length ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">
          {ar ? 'لا فروع بعد. أضف الفرع الأول.' : 'No branches yet. Add the first one.'}
        </p>
      ) : null}
    </div>
  );
}
