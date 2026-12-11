import Link from 'next/link';
import {
  Building2, MapPin, Phone, Users, Stethoscope, Plus, Clock, ChevronLeft, ChevronRight,
  CheckCircle2, AlertCircle, ArrowUpRight, Layers, Navigation, ArrowLeft, ArrowRight,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { organizationBranches } from '@/lib/demo-data';
import { cn } from '@nabd/ui-web';

const branchDetails: Record<string, { hours: string; occupancy: number; services: number; revenue: string }> = {
  b1: { hours: '8:00 ص — 9:00 م', occupancy: 82, services: 28, revenue: '1.18M' },
  b2: { hours: '9:00 ص — 8:00 م', occupancy: 64, services: 19, revenue: '520K' },
  b3: { hours: 'قيد التجهيز', occupancy: 0, services: 12, revenue: '—' },
};

export default async function OrgBranchesPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الفروع' : 'Branches'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'إدارة المواقع، ساعات العمل، والسعة — كل فرع بفريقه وخدماته.' : 'Manage locations, hours, and capacity — each branch with its own team and services.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
          <Plus className="h-4 w-4" /> {locale === 'ar' ? 'فرع جديد' : 'New branch'}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: locale === 'ar' ? 'الفروع النشطة' : 'Active branches', value: '2', icon: Building2, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'إجمالي الأطباء' : 'Total doctors', value: '18', icon: Stethoscope, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'إجمالي الموظفين' : 'Total staff', value: '36', icon: Users, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-5 w-5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {organizationBranches.map((branch) => {
            const detail = branchDetails[branch.id];
            const active = branch.status === 'نشط';
            return (
              <article key={branch.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl', active ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600')}>
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-bold text-navy-900">{branch.name}</h2>
                        <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>{branch.status}</span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500"><MapPin className="h-3 w-3" /> {branch.address} · {branch.city}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400" dir="ltr"><Phone className="h-3 w-3" /> {branch.phone}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-navy-800 hover:bg-slate-50">
                      {locale === 'ar' ? 'تعديل' : 'Edit'}
                    </button>
                    <Link href="/org/staff" className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-navy-800 hover:bg-slate-50">
                      {locale === 'ar' ? 'الفريق' : 'Team'} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: locale === 'ar' ? 'الأطباء' : 'Doctors', value: branch.doctors },
                    { label: locale === 'ar' ? 'الموظفون' : 'Staff', value: branch.staff },
                    { label: locale === 'ar' ? 'الخدمات' : 'Services', value: detail.services },
                    { label: locale === 'ar' ? 'الإيراد' : 'Revenue', value: detail.revenue },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-[8px] text-slate-400">{item.label}</p>
                      <p className="mt-0.5 text-xs font-extrabold text-navy-900">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-[9px] text-slate-500">
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3 text-blue-500" /> {detail.hours}</span>
                  <span className="flex items-center gap-1"><Layers className="h-3 w-3 text-blue-500" /> {branch.doctors} {locale === 'ar' ? 'طبيبًا' : 'doctors'}</span>
                  {active && (
                    <span className="ms-auto flex items-center gap-1.5">
                      {locale === 'ar' ? 'الإشغال' : 'Occupancy'}
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-500" style={{ width: `${detail.occupancy}%` }} /></span>
                      <strong className="text-navy-900">{detail.occupancy}%</strong>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <aside className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Navigation className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'خريطة الفروع' : 'Branch map'}</h2>
              <span className="text-[8px] text-slate-400">{locale === 'ar' ? 'عرض توضيحي' : 'Illustrative'}</span>
            </div>
            <div className="relative h-52 bg-slate-50">
              <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px)', backgroundSize: '28px 28px' }} aria-hidden />
              <div className="absolute start-[30%] top-[38%] flex flex-col items-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-white shadow-lg ring-4 ring-navy-800/20"><Building2 className="h-4 w-4" /></span>
                <span className="mt-1 rounded bg-white px-1.5 py-0.5 text-[7px] font-bold text-navy-900 shadow-sm">{locale === 'ar' ? 'حدة' : 'Hadda'}</span>
              </div>
              <div className="absolute start-[62%] top-[62%] flex flex-col items-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500 text-white shadow-lg ring-4 ring-blue-500/20"><Building2 className="h-3.5 w-3.5" /></span>
                <span className="mt-1 rounded bg-white px-1.5 py-0.5 text-[7px] font-bold text-navy-900 shadow-sm">{locale === 'ar' ? 'السبعين' : 'Sabeen'}</span>
              </div>
              <div className="absolute start-[18%] top-[74%] flex flex-col items-center opacity-60">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-white shadow"><Building2 className="h-3 w-3" /></span>
                <span className="mt-1 rounded bg-white px-1.5 py-0.5 text-[7px] font-bold text-slate-500 shadow-sm">{locale === 'ar' ? 'عدن' : 'Aden'}</span>
              </div>
            </div>
            <div className="p-3">
              <p className="flex items-start gap-1.5 text-[8px] leading-4 text-slate-400"><AlertCircle className="mt-0.5 h-3 w-3 shrink-0" /> {locale === 'ar' ? 'الخريطة توضيحية فقط. سيتم ربط الخريطة الفعلية عند إضافة بيانات المواقع.' : 'The map is illustrative only. Real geolocation will be wired when location data is added.'}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'ساعات العمل' : 'Opening hours'}</h2>
            <div className="mt-2 space-y-1.5 text-[9px]">
              {[
                { day: locale === 'ar' ? 'السبت — الخميس' : 'Sat — Thu', hours: '8:00 — 21:00' },
                { day: locale === 'ar' ? 'الجمعة' : 'Friday', hours: '14:00 — 20:00' },
                { day: locale === 'ar' ? 'الطوارئ' : 'Emergency', hours: '24/7' },
              ].map((row) => (
                <div key={row.day} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-slate-500">{row.day}</span>
                  <span className="font-bold text-navy-900" dir="ltr">{row.hours}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-emerald-900"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> {locale === 'ar' ? 'فرع عدن قيد التجهيز' : 'Aden branch in setup'}</h2>
            <p className="mt-1 text-[9px] leading-4 text-emerald-800">{locale === 'ar' ? 'أكمل بيانات الترخيص والطاقم ثم أرسل طلب التفعيل. لن يظهر الفرع للمرضى قبل الاعتماد.' : 'Complete licensing and staffing, then request activation. The branch will not appear to patients before approval.'}</p>
            <button type="button" className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[9px] font-bold text-emerald-800 ring-1 ring-emerald-200">{locale === 'ar' ? 'استكمال البيانات' : 'Complete setup'} <Arrow className="h-3 w-3" /></button>
          </div>
        </aside>
      </div>
    </div>
  );
}
