import {
  ChartNoAxesCombined, Download, CalendarDays, TrendingUp, Users, Clock, ArrowLeft, ArrowRight,
  Stethoscope, Wallet, Star, Timer, CheckCircle2,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const appointmentsByDay = [
  { label: 'السبت', value: 24 }, { label: 'الأحد', value: 31 }, { label: 'الاثنين', value: 28 },
  { label: 'الثلاثاء', value: 35 }, { label: 'الأربعاء', value: 30 }, { label: 'الخميس', value: 22 },
  { label: 'الجمعة', value: 12 },
];

const topDoctors = [
  { name: 'د. سارة العبسي', specialty: 'طب الأسرة', visits: 148, rating: 4.9, revenue: 1184000 },
  { name: 'د. يوسف الريمي', specialty: 'الباطنة', visits: 122, rating: 4.7, revenue: 976000 },
  { name: 'د. مريم الشامي', specialty: 'الأطفال', visits: 104, rating: 4.9, revenue: 728000 },
  { name: 'د. أحمد الحداد', specialty: 'القلب', visits: 61, rating: 4.8, revenue: 732000 },
];

const serviceMix = [
  { name: 'استشارات', value: 58, tone: 'bg-navy-800' },
  { name: 'متابعة مزمنة', value: 21, tone: 'bg-blue-500' },
  { name: 'فحوصات شاملة', value: 12, tone: 'bg-emerald-500' },
  { name: 'عن بُعد', value: 9, tone: 'bg-amber-400' },
];

const funnel = [
  { label: 'مشاهدات الملف', value: 4820, pct: 100 },
  { label: 'بدء الحجز', value: 1264, pct: 62 },
  { label: 'حجز مكتمل', value: 812, pct: 40 },
  { label: 'حضور الزيارة', value: 779, pct: 38 },
];

export default async function OrgReportsPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const max = Math.max(...appointmentsByDay.map((day) => day.value));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'التقارير والتحليلات' : 'Reports & analytics'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'أداء المؤسسة خلال آخر 30 يومًا — المواعيد، الأطباء، الإيراد، والاحتفاظ.' : 'Organization performance over the last 30 days — visits, doctors, revenue, and retention.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-navy-800">
            <option>{locale === 'ar' ? 'آخر 30 يومًا' : 'Last 30 days'}</option>
            <option>{locale === 'ar' ? 'آخر 90 يومًا' : 'Last 90 days'}</option>
            <option>{locale === 'ar' ? 'هذا العام' : 'This year'}</option>
          </select>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <Download className="h-4 w-4" /> {locale === 'ar' ? 'تنزيل التقرير' : 'Download report'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: locale === 'ar' ? 'زيارات مكتملة' : 'Completed visits', value: '779', icon: CheckCircle2, delta: '+9.2%' },
          { label: locale === 'ar' ? 'مريض جديد' : 'New patients', value: '186', icon: Users, delta: '+14.1%' },
          { label: locale === 'ar' ? 'متوسط الانتظار' : 'Avg. wait', value: '14 د', icon: Timer, delta: '-8.0%' },
          { label: locale === 'ar' ? 'تقييم المرضى' : 'Patient rating', value: '4.9', icon: Star, delta: '+0.1' },
          { label: locale === 'ar' ? 'إيراد الفترة' : 'Period revenue', value: formatMoney(1840000, 'YER', locale), icon: Wallet, delta: '+8.4%' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-3.5">
            <metric.icon className="h-4 w-4 text-blue-500" />
            <p className="mt-2 truncate text-sm font-extrabold text-navy-900">{metric.value}</p>
            <p className="text-[8px] text-slate-400">{metric.label}</p>
            <p className="mt-1 text-[8px] font-bold text-emerald-600">{metric.delta}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><ChartNoAxesCombined className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المواعيد حسب اليوم' : 'Appointments by day'}</h2>
            <span className="text-[8px] text-slate-400">{locale === 'ar' ? 'آخر 7 أيام' : 'Last 7 days'}</span>
          </div>
          <div className="mt-4 flex h-44 items-end gap-3">
            {appointmentsByDay.map((day, index) => (
              <div key={day.label} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[8px] font-bold text-slate-400">{day.value}</span>
                <div className={cn('w-full rounded-t-lg transition', index === 3 ? 'bg-navy-800' : 'bg-blue-100 hover:bg-blue-200')} style={{ height: `${(day.value / max) * 100}%` }} />
                <span className={cn('text-[8px]', index === 3 ? 'font-bold text-navy-900' : 'text-slate-400')}>{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'قمع التحويل' : 'Conversion funnel'}</h2>
          <div className="mt-3 space-y-2.5">
            {funnel.map((step) => (
              <div key={step.label}>
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-500">{step.label}</span>
                  <span className="font-bold text-navy-900">{step.pct}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-500" style={{ width: `${step.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[8px] leading-4 text-slate-500">
            {locale === 'ar' ? '96% من المرضى الذين حجزوا حضروا أو أعادوا الجدولة مسبقًا.' : '96% of patients who booked attended or rescheduled in advance.'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أداء الأطباء' : 'Doctor performance'}</h2>
            <span className="text-[9px] text-slate-400">{locale === 'ar' ? 'مرتب حسب الزيارات' : 'Sorted by visits'}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-start text-[11px]">
              <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الزيارات' : 'Visits'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'التقييم' : 'Rating'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الإيراد' : 'Revenue'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topDoctors.map((doctor, index) => (
                  <tr key={doctor.name} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-[9px] font-bold text-navy-800">{index + 1}</span>
                        <div>
                          <p className="font-bold text-navy-900">{doctor.name}</p>
                          <p className="text-[8px] text-slate-400">{doctor.specialty}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{doctor.visits}</td>
                    <td className="px-4 py-3"><span className="flex items-center gap-1 text-amber-600"><Star className="h-3 w-3 fill-amber-400" /> {doctor.rating}</span></td>
                    <td className="px-4 py-3 text-slate-500">{formatMoney(doctor.revenue, 'YER', locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'مزيج الخدمات' : 'Service mix'}</h2>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full">
            {serviceMix.map((service) => <div key={service.name} className={service.tone} style={{ width: `${service.value}%` }} />)}
          </div>
          <div className="mt-3 space-y-2">
            {serviceMix.map((service) => (
              <div key={service.name} className="flex items-center gap-2 text-[9px]">
                <span className={cn('h-2 w-2 rounded-full', service.tone)} />
                <span className="flex-1 text-slate-500">{service.name}</span>
                <span className="font-bold text-navy-900">{service.value}%</span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3">
            <p className="text-[8px] text-slate-400">{locale === 'ar' ? 'الخدمة الأعلى نموًا' : 'Fastest-growing service'}</p>
            <p className="mt-0.5 text-[11px] font-bold text-navy-900">{locale === 'ar' ? 'الاستشارة عن بُعد' : 'Video consultation'}</p>
            <p className="text-[8px] font-semibold text-emerald-600">+24% {locale === 'ar' ? 'خلال 30 يومًا' : 'in 30 days'}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-[9px] text-slate-500">
        <CalendarDays className="h-4 w-4 text-blue-500" />
        {locale === 'ar' ? 'تُحدَّث التقارير كل 6 ساعات. الأرقام تجريبية في هذه النسخة.' : 'Reports refresh every 6 hours. Figures are demo data in this build.'}
        <button type="button" className="ms-auto inline-flex items-center gap-1 font-bold text-blue-600">{locale === 'ar' ? 'جدولة تقرير أسبوعي' : 'Schedule weekly report'} <Arrow className="h-3 w-3" /></button>
      </div>
    </div>
  );
}
