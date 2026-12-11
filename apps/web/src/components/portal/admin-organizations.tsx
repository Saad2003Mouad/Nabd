'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2, Search, Plus, MoreHorizontal, BadgeCheck, Users, Stethoscope, Wallet,
  MapPin, ChevronRight, Download, Filter,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { formatMoney, formatNumber } from '@/lib/format';

type Org = {
  id: string;
  name: string;
  type: string;
  city: string;
  doctors: number;
  patients: number;
  plan: string;
  gmv: number;
  status: 'ACTIVE' | 'TRIAL' | 'SUSPENDED';
  verified: boolean;
};

const organizations: Org[] = [
  { id: 'o1', name: 'مركز نبض الطبي', type: 'مركز طبي', city: 'صنعاء', doctors: 18, patients: 1248, plan: 'Professional', gmv: 22600000, status: 'ACTIVE', verified: true },
  { id: 'o2', name: 'مستشفى راحة', type: 'مستشفى', city: 'صنعاء', doctors: 42, patients: 3820, plan: 'Enterprise', gmv: 19400000, status: 'ACTIVE', verified: true },
  { id: 'o3', name: 'عيادة السلام التخصصية', type: 'عيادة', city: 'عدن', doctors: 9, patients: 640, plan: 'Professional', gmv: 9800000, status: 'ACTIVE', verified: true },
  { id: 'o4', name: 'مختبر أمين الطبي', type: 'مختبر', city: 'تعز', doctors: 4, patients: 2210, plan: 'Starter', gmv: 4100000, status: 'ACTIVE', verified: true },
  { id: 'o5', name: 'مركز سكان للأشعة', type: 'أشعة', city: 'صنعاء', doctors: 6, patients: 980, plan: 'Starter', gmv: 3600000, status: 'TRIAL', verified: true },
  { id: 'o6', name: 'عيادة الشفاء للطب الأسرة', type: 'عيادة', city: 'إب', doctors: 5, patients: 310, plan: 'Trial', gmv: 620000, status: 'TRIAL', verified: false },
  { id: 'o7', name: 'مستشفى الحياة', type: 'مستشفى', city: 'عدن', doctors: 26, patients: 1820, plan: 'Professional', gmv: 7400000, status: 'SUSPENDED', verified: false },
];

const statusMeta = {
  ACTIVE: { ar: 'نشط', en: 'Active', tone: 'bg-emerald-50 text-emerald-700' },
  TRIAL: { ar: 'تجريبي', en: 'Trial', tone: 'bg-blue-50 text-blue-700' },
  SUSPENDED: { ar: 'موقوف', en: 'Suspended', tone: 'bg-red-50 text-red-600' },
} as const;

export function AdminOrganizations({ locale }: { locale: Locale }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | Org['status']>('all');

  const filtered = useMemo(
    () =>
      organizations.filter((organization) => {
        const matchesStatus = status === 'all' || organization.status === status;
        const matchesQuery = !query.trim() || `${organization.name} ${organization.city} ${organization.type}`.includes(query.trim());
        return matchesStatus && matchesQuery;
      }),
    [query, status],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المؤسسات' : 'Organizations'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'كل المؤسسات المسجلة في المنصة — الحالة، الباقة، والاستخدام.' : 'Every organization on the platform — status, plan, and usage.'}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy-800"><Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير' : 'Export'}</button>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white"><Plus className="h-4 w-4" /> {locale === 'ar' ? 'إضافة مؤسسة' : 'Add organization'}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي المؤسسات' : 'Total organizations', value: organizations.length, icon: Building2, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'نشطة' : 'Active', value: organizations.filter((organization) => organization.status === 'ACTIVE').length, icon: BadgeCheck, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'تجريبية' : 'On trial', value: organizations.filter((organization) => organization.status === 'TRIAL').length, icon: Users, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'إجمالي GMV' : 'Total GMV', value: formatMoney(organizations.reduce((sum, organization) => sum + organization.gmv, 0), 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'ابحث بالاسم أو المدينة…' : 'Search name or city…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <div className="flex gap-1">
            {[
              { key: 'all' as const, ar: 'الكل', en: 'All' },
              { key: 'ACTIVE' as const, ar: 'نشط', en: 'Active' },
              { key: 'TRIAL' as const, ar: 'تجريبي', en: 'Trial' },
              { key: 'SUSPENDED' as const, ar: 'موقوف', en: 'Suspended' },
            ].map((filter) => (
              <button key={filter.key} type="button" onClick={() => setStatus(filter.key)} className={cn('rounded-full px-3 py-1.5 text-[9px] font-bold', status === filter.key ? 'bg-navy-800 text-white' : 'bg-slate-50 text-slate-500')}>
                {locale === 'ar' ? filter.ar : filter.en}
              </button>
            ))}
          </div>
          <button type="button" className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[9px] font-bold text-slate-500"><Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'فلاتر' : 'Filters'}</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'النوع' : 'Type'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الأطباء' : 'Doctors'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المرضى' : 'Patients'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الباقة' : 'Plan'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">GMV</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((organization) => {
                const meta = statusMeta[organization.status];
                return (
                  <tr key={organization.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[10px] font-bold text-navy-800">{organization.name.charAt(0)}</span>
                        <div>
                          <div className="flex items-center gap-1">
                            <p className="font-bold text-navy-900">{organization.name}</p>
                            {organization.verified && <BadgeCheck className="h-3 w-3 text-emerald-500" />}
                          </div>
                          <p className="flex items-center gap-0.5 text-[8px] text-slate-400"><MapPin className="h-2.5 w-2.5" /> {organization.city}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{organization.type}</td>
                    <td className="px-4 py-3"><span className="flex items-center gap-1 text-slate-500"><Stethoscope className="h-3 w-3" /> {organization.doctors}</span></td>
                    <td className="px-4 py-3 text-slate-500">{formatNumber(organization.patients, locale)}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-600">{organization.plan}</span></td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{formatMoney(organization.gmv, 'YER', locale)}</td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', meta.tone)}>{locale === 'ar' ? meta.ar : meta.en}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link href="/admin/verification" className="flex h-7 items-center rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-navy-800 hover:bg-slate-50">{locale === 'ar' ? 'ملف' : 'View'}</Link>
                        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="More"><MoreHorizontal className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-400">
        <span>{locale === 'ar' ? `عرض ${filtered.length} من ${organizations.length}` : `Showing ${filtered.length} of ${organizations.length}`}</span>
        <Link href="/admin/verification" className="flex items-center gap-1 font-bold text-blue-600">{locale === 'ar' ? 'طلبات الاعتماد المعلقة' : 'Pending verification'} <ChevronRight className={cn('h-3 w-3', locale === 'ar' && 'rotate-180')} /></Link>
      </div>
    </div>
  );
}
