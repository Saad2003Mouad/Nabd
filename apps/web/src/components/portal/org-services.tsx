'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarCheck2, Clock, Loader2, Plus, Power, Stethoscope, Video } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type ServiceRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: string;
  durationMinutes: number;
  price: number;
  currency: string;
  isActive: boolean;
  isBookable: boolean;
  departmentName: string | null;
};

export type DepartmentOption = { id: string; name: string; code: string };

const TYPES = [
  { value: 'CONSULTATION', ar: 'استشارة', en: 'Consultation' },
  { value: 'FOLLOW_UP', ar: 'متابعة', en: 'Follow-up' },
  { value: 'CHECKUP', ar: 'فحص', en: 'Checkup' },
  { value: 'PROCEDURE', ar: 'إجراء', en: 'Procedure' },
  { value: 'TELEMEDICINE', ar: 'عن بعد', en: 'Telemedicine' },
  { value: 'LAB', ar: 'مختبر', en: 'Lab' },
  { value: 'IMAGING', ar: 'أشعة', en: 'Imaging' },
];

export function OrgServices({
  locale,
  initial,
  departments,
}: {
  locale: Locale;
  initial: ServiceRow[];
  departments: DepartmentOption[];
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'CONSULTATION',
    durationMinutes: '30',
    price: '0',
    description: '',
    departmentId: '',
    isBookable: true,
  });

  async function patch(row: ServiceRow, payload: { isActive?: boolean; isBookable?: boolean }) {
    setBusyId(row.id);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/services/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الخدمة.' : 'Could not update the service.'));
      setRows((current) =>
        current.map((item) =>
          item.id === row.id
            ? {
                ...item,
                ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
                ...(payload.isBookable !== undefined ? { isBookable: payload.isBookable } : {}),
              }
            : item,
        ),
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الخدمة.' : 'Could not update the service.');
    } finally {
      setBusyId('');
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/org/services', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          type: form.type,
          durationMinutes: Number(form.durationMinutes) || 30,
          price: Number(form.price) || 0,
          isBookable: form.isBookable,
          ...(form.departmentId ? { departmentId: form.departmentId } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء الخدمة.' : 'Could not create the service.'));
      setRows((current) => [
        ...current,
        {
          id: body.data.id,
          code: body.data.code,
          name: body.data.name,
          description: body.data.description,
          type: body.data.type,
          durationMinutes: body.data.durationMinutes,
          price: Number(body.data.price ?? 0),
          currency: body.data.currency,
          isActive: body.data.isActive,
          isBookable: body.data.isBookable ?? form.isBookable,
          departmentName: departments.find((item) => item.id === form.departmentId)?.name ?? null,
        },
      ]);
      setOpen(false);
      setForm({ code: '', name: '', type: 'CONSULTATION', durationMinutes: '30', price: '0', description: '', departmentId: '', isBookable: true });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء الخدمة.' : 'Could not create the service.');
    } finally {
      setLoading(false);
    }
  }

  const money = (value: number, currency: string) =>
    new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(value);

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">
          {ar
            ? `${rows.filter((row) => row.isActive).length} نشطة · ${rows.filter((row) => row.isActive && row.isBookable).length} قابلة للحجز من ${rows.length}`
            : `${rows.filter((row) => row.isActive).length} active · ${rows.filter((row) => row.isActive && row.isBookable).length} bookable of ${rows.length}`}
        </p>
        <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white">
          <Plus className="h-3.5 w-3.5" /> {ar ? 'خدمة جديدة' : 'New service'}
        </button>
      </div>

      {open ? (
        <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الكود' : 'Code'}
            <input dir="ltr" required maxLength={24} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="CONS-01" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'الاسم' : 'Name'}
            <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'النوع' : 'Type'}
            <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
              {TYPES.map((type) => <option key={type.value} value={type.value}>{ar ? type.ar : type.en}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المدة (دقيقة)' : 'Duration (min)'}
            <input type="number" min={5} max={240} required value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'السعر' : 'Price'}
            <input type="number" min={0} required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'القسم (اختياري)' : 'Department (optional)'}
            <select value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
              <option value="">{ar ? 'بدون قسم' : 'No department'}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'وصف (اختياري)' : 'Description (optional)'}
            <input maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-[10px] font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={form.isBookable}
              onChange={(event) => setForm({ ...form, isBookable: event.target.checked })}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300"
            />
            <span>
              {ar ? 'قابلة للحجز للمرضى' : 'Bookable by patients'}
              <span className="mt-0.5 block text-[8px] font-normal leading-4 text-slate-500">
                {ar
                  ? 'الخدمة غير القابلة للحجز تبقى في قائمة المؤسسة ولا تظهر للمرضى.'
                  : 'Non-bookable services remain in your catalog but stay hidden from patients.'}
              </span>
            </span>
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={loading} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {ar ? 'إضافة الخدمة' : 'Create service'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <article key={row.id} className={cn('rounded-2xl border bg-white p-4', row.isActive ? 'border-slate-200' : 'border-slate-100 opacity-70')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12px] font-extrabold text-navy-900">{row.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[9px] text-slate-400">
                  <span className="font-mono">{row.code}</span>
                  {row.departmentName ? <span>· {row.departmentName}</span> : null}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold', row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                  {row.isActive ? (ar ? 'نشطة' : 'Active') : ar ? 'موقوفة' : 'Inactive'}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold',
                    row.isBookable ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500',
                  )}
                >
                  {row.isBookable ? (ar ? 'قابلة للحجز' : 'Bookable') : ar ? 'غير قابلة للحجز' : 'Not bookable'}
                </span>
              </div>
            </div>
            {row.description ? <p className="mt-2 line-clamp-2 text-[9px] leading-5 text-slate-500">{row.description}</p> : null}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[9px] text-slate-500">
              <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{row.durationMinutes} {ar ? 'دقيقة' : 'min'}</span>
              <span className="inline-flex items-center gap-1">{row.type === 'TELEMEDICINE' ? <Video className="h-3 w-3 text-blue-500" /> : <Stethoscope className="h-3 w-3 text-slate-400" />}{ar ? TYPES.find((type) => type.value === row.type)?.ar : TYPES.find((type) => type.value === row.type)?.en}</span>
              <span className="ms-auto text-[11px] font-extrabold text-navy-900">{money(row.price, row.currency)}</span>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => void patch(row, { isBookable: !row.isBookable })}
                disabled={busyId === row.id}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[9px] font-bold disabled:opacity-50',
                  row.isBookable
                    ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100',
                )}
              >
                {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CalendarCheck2 className="h-3 w-3" />}
                {row.isBookable ? (ar ? 'إيقاف الحجز' : 'Stop booking') : ar ? 'جعلها قابلة للحجز' : 'Make bookable'}
              </button>
              <button
                type="button"
                onClick={() => void patch(row, { isActive: !row.isActive })}
                disabled={busyId === row.id}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 disabled:opacity-50"
              >
                {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Power className="h-3 w-3" />}
                {row.isActive ? (ar ? 'إيقاف الخدمة' : 'Deactivate') : ar ? 'تفعيل الخدمة' : 'Activate'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {!rows.length ? <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">{ar ? 'لا خدمات بعد. أضف أول خدمة ليتمكن المرضى من الحجز.' : 'No services yet. Add one so patients can book.'}</p> : null}
    </div>
  );
}
