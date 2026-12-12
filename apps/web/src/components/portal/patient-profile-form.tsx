'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';

type Values = {
  name: string;
  phone: string;
  city: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
};

export function PatientProfileForm({ locale, initial }: { locale: 'ar' | 'en'; initial: Values }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [values, setValues] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function set<K extends keyof Values>(key: K, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch('/api/v1/me', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          phone: values.phone.trim() || undefined,
          city: values.city.trim() || undefined,
          address: values.address.trim() || undefined,
          emergencyName: values.emergencyName.trim() || undefined,
          emergencyPhone: values.emergencyPhone.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ التغييرات.' : 'Could not save changes.'));
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ التغييرات.' : 'Could not save changes.');
    } finally {
      setLoading(false);
    }
  }

  const fields: Array<{ key: keyof Values; label: string; type?: string; dir?: 'rtl' | 'ltr'; span?: boolean }> = [
    { key: 'name', label: ar ? 'الاسم الكامل' : 'Full name' },
    { key: 'phone', label: ar ? 'رقم الهاتف' : 'Phone', dir: 'ltr' },
    { key: 'city', label: ar ? 'المدينة' : 'City' },
    { key: 'address', label: ar ? 'العنوان' : 'Address', span: true },
    { key: 'emergencyName', label: ar ? 'اسم جهة الاتصال للطوارئ' : 'Emergency contact name' },
    { key: 'emergencyPhone', label: ar ? 'هاتف الطوارئ' : 'Emergency phone', dir: 'ltr' },
  ];

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      {fields.map((field) => (
        <label key={field.key} className={`grid gap-1 text-[9px] font-bold text-slate-500 ${field.span ? 'sm:col-span-2' : ''}`}>
          {field.label}
          <input
            type={field.type ?? 'text'}
            dir={field.dir}
            value={values[field.key]}
            onChange={(event) => set(field.key, event.target.value)}
            required={field.key === 'name'}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
          />
        </label>
      ))}
      {error ? <p className="sm:col-span-2 text-[10px] text-rose-600">{error}</p> : null}
      {saved ? <p className="sm:col-span-2 text-[10px] text-emerald-600">{ar ? 'تم حفظ التغييرات.' : 'Changes saved.'}</p> : null}
      <div className="sm:col-span-2 flex justify-end">
        <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-60">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {ar ? 'حفظ التغييرات' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
