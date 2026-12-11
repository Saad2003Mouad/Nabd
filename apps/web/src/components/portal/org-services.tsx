'use client';

import { useState } from 'react';
import {
  BriefcaseMedical, Plus, Clock, Wallet, CalendarDays, MoreHorizontal, X, Check,
  PauseCircle, PlayCircle, Search, Layers,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { organizationServices } from '@/lib/demo-data';
import { formatMoney } from '@/lib/format';

type Service = { id: string; name: string; department: string; duration: number; price: number; status: string; bookings: number };

export function OrgServices({ locale }: { locale: Locale }) {
  const [services, setServices] = useState<Service[]>(organizationServices);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', department: 'طب الأسرة', duration: 30, price: 8000 });

  const filtered = services.filter((service) => !query.trim() || `${service.name} ${service.department}`.includes(query.trim()));

  function toggle(id: string) {
    setServices((current) => current.map((service) => (service.id === id ? { ...service, status: service.status === 'نشط' ? 'متوقف' : 'نشط' } : service)));
  }

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;
    setServices((current) => [
      ...current,
      { id: `sv_${Date.now()}`, name: form.name, department: form.department, duration: Number(form.duration), price: Number(form.price), status: 'نشط', bookings: 0 },
    ]);
    setOpen(false);
    setForm({ name: '', department: 'طب الأسرة', duration: 30, price: 8000 });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الخدمات والأسعار' : 'Services & pricing'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'ما تقدمه المؤسسة، ومدته، وسعره، وأين يُحجز.' : 'What your organization offers, how long it takes, its price, and where it is booked.'}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
          <Plus className="h-4 w-4" /> {locale === 'ar' ? 'خدمة جديدة' : 'New service'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'خدمات نشطة' : 'Active services', value: services.filter((item) => item.status === 'نشط').length, icon: BriefcaseMedical, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'إجمالي الحجوزات' : 'Total bookings', value: '372', icon: CalendarDays, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'متوسط السعر' : 'Avg. price', value: formatMoney(8166, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white' },
          { label: locale === 'ar' ? 'متوسط المدة' : 'Avg. duration', value: `27 ${locale === 'ar' ? 'د' : 'min'}`, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'ابحث في الخدمات…' : 'Search services…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((service) => (
              <article key={service.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', service.status === 'نشط' ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400')}>
                      <BriefcaseMedical className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold text-navy-900">{service.name}</p>
                      <p className="text-[8px] text-slate-400">{service.department}</p>
                    </div>
                  </div>
                  <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', service.status === 'نشط' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{service.status}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5 text-[9px]">
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{locale === 'ar' ? 'المدة' : 'Duration'}</p><p className="mt-0.5 font-bold text-navy-900">{service.duration} {locale === 'ar' ? 'د' : 'min'}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{locale === 'ar' ? 'السعر' : 'Price'}</p><p className="mt-0.5 font-bold text-navy-900">{formatMoney(service.price, 'YER', locale)}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{locale === 'ar' ? 'الحجوزات' : 'Bookings'}</p><p className="mt-0.5 font-bold text-navy-900">{service.bookings}</p></div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button type="button" onClick={() => toggle(service.id)} className={cn('inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-bold', service.status === 'نشط' ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100')}>
                    {service.status === 'نشط' ? <PauseCircle className="h-3 w-3" /> : <PlayCircle className="h-3 w-3" />}
                    {service.status === 'نشط' ? (locale === 'ar' ? 'إيقاف مؤقت' : 'Pause') : (locale === 'ar' ? 'تفعيل' : 'Activate')}
                  </button>
                  <button type="button" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="More"><MoreHorizontal className="h-4 w-4" /></button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Layers className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'حسب القسم' : 'By department'}</h2>
            <div className="mt-2.5 space-y-1.5">
              {[
                { name: 'طب الأسرة', count: 3, tone: 'bg-blue-400' },
                { name: 'الأطفال', count: 1, tone: 'bg-emerald-400' },
                { name: 'الباطنة', count: 1, tone: 'bg-amber-400' },
                { name: 'القلب', count: 1, tone: 'bg-red-400' },
              ].map((department) => (
                <div key={department.name} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px]">
                  <span className={`h-2 w-2 rounded-full ${department.tone}`} />
                  <span className="flex-1 font-semibold text-navy-900">{department.name}</span>
                  <span className="text-slate-400">{department.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'قواعد التسعير' : 'Pricing rules'}</h2>
            <ul className="mt-2 grid gap-2 text-[9px] leading-4 text-slate-500">
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'الأسعار بالريال اليمني وتشمل الضريبة إن وجدت.' : 'Prices are in YER and include tax where applicable.'}</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'تغيير السعر لا يؤثر على الحجوزات المؤكدة.' : 'Price changes do not affect confirmed bookings.'}</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'يمكن ربط خدمة بفروع محددة.' : 'Services can be limited to specific branches.'}</li>
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-[9px] leading-4 text-blue-800">{locale === 'ar' ? 'الدفع الإلكتروني غير مفعّل بعد. تُسجَّل المدفوعات نقدًا أو عند تفعيل بوابة الدفع.' : 'Online payments are not enabled yet. Payments are recorded cash or when the gateway is enabled.'}</p>
          </div>
        </aside>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Close" />
          <form onSubmit={create} className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'خدمة جديدة' : 'New service'}</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[9px] font-semibold text-amber-700">{locale === 'ar' ? 'عرض تجريبي — لا يتم حفظ أي بيانات.' : 'Demo preview — nothing is saved.'}</p>
            <label className="mt-3 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'اسم الخدمة' : 'Service name'}
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required className="h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-normal outline-none focus:border-blue-400" />
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'القسم' : 'Department'}
                <select value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal">
                  {['طب الأسرة', 'الأطفال', 'الباطنة', 'القلب', 'الجلدية'].map((department) => <option key={department}>{department}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'المدة (دقيقة)' : 'Duration (min)'}
                <input type="number" min={10} step={5} value={form.duration} onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal" />
              </label>
            </div>
            <label className="mt-2 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'السعر (ر.ي)' : 'Price (YER)'}
              <input type="number" min={0} step={500} value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal" />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-slate-500">{locale === 'ar' ? 'إلغاء' : 'Cancel'}</button>
              <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-[11px] font-bold text-white"><Plus className="h-3.5 w-3.5" /> {locale === 'ar' ? 'إضافة' : 'Create'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
