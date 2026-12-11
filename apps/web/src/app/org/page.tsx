import Link from 'next/link';
import {
  CalendarDays, Users, Wallet, Percent, ArrowLeft, ArrowRight, TrendingUp, TrendingDown,
  Clock, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight, Building2, Star, BadgeCheck,
  UserCog, BriefcaseMedical, Megaphone, CircleDollarSign, Timer,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import {
  organizationStats, organizationAppointments, organizationBranches, organizationServices,
  organizationInvoices,
} from '@/lib/demo-data';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const revenueSeries = [
  { label: 'يوليو', value: 62 }, { label: 'أغسطس', value: 71 }, { label: 'سبتمبر', value: 68 },
  { label: 'أكتوبر', value: 82 }, { label: 'نوفمبر', value: 88 }, { label: 'ديسمبر', value: 74 },
];

const statusTone: Record<string, string> = {
  'مكتمل': 'bg-emerald-50 text-emerald-700',
  'جارٍ': 'bg-blue-50 text-blue-700',
  'بانتظار': 'bg-amber-50 text-amber-700',
  'مؤكد': 'bg-slate-100 text-slate-600',
};

export default async function OrgDashboard() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-400">{formatDate(new Date(), locale, { weekday: 'long' })}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy-900">
            {locale === 'ar' ? 'لوحة المؤسسة' : 'Organization dashboard'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'نظرة شاملة على الأداء اليومي — مركز نبض الطبي.' : 'A complete view of daily performance — NABD Medical Center.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/org/appointments" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white transition hover:bg-navy-900">
            <CalendarDays className="h-4 w-4" /> {locale === 'ar' ? 'إدارة المواعيد' : 'Manage appointments'}
          </Link>
          <Link href="/org/reports" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
            <TrendingUp className="h-4 w-4" /> {locale === 'ar' ? 'التقارير' : 'Reports'}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'مواعيد اليوم' : 'Today’s appointments', value: formatNumber(organizationStats.todayAppointments, locale), icon: CalendarDays, tone: 'bg-blue-50 text-blue-600', trend: '+12%', up: true },
          { label: locale === 'ar' ? 'إجمالي المرضى' : 'Total patients', value: formatNumber(organizationStats.patients, locale), icon: Users, tone: 'bg-emerald-50 text-emerald-600', trend: '+86', up: true },
          { label: locale === 'ar' ? 'إيراد الشهر' : 'Revenue this month', value: formatMoney(organizationStats.revenueMonth, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white', trend: '+8.4%', up: true },
          { label: locale === 'ar' ? 'نسبة الإشغال' : 'Occupancy', value: `${organizationStats.occupancy}%`, icon: Percent, tone: 'bg-amber-50 text-amber-600', trend: '-2.1%', up: false },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
              <span className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[8px] font-bold ${stat.up ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
                {stat.up ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />} {stat.trend}
              </span>
            </div>
            <p className="mt-3 truncate text-lg font-extrabold text-navy-900">{stat.value}</p>
            <p className="text-[9px] text-slate-400">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الإيرادات' : 'Revenue'}</h2>
              <p className="mt-0.5 text-[10px] text-slate-400">{locale === 'ar' ? 'آخر 6 أشهر · ر.ي' : 'Last 6 months · YER'}</p>
            </div>
            <div className="flex items-center gap-3 text-[9px]">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-navy-800" /> {locale === 'ar' ? 'الإيراد' : 'Revenue'}</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-200" /> {locale === 'ar' ? 'المصروف' : 'Expenses'}</span>
            </div>
          </div>
          <div className="mt-4 flex h-44 items-end gap-3">
            {revenueSeries.map((item, index) => (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full items-end justify-center gap-1" style={{ height: '100%' }}>
                  <div className="w-1/2 rounded-t-lg bg-navy-800/90 transition hover:bg-navy-800" style={{ height: `${item.value}%` }} />
                  <div className="w-1/3 rounded-t-lg bg-blue-200" style={{ height: `${item.value * 0.45}%` }} />
                </div>
                <span className={cn('text-[8px]', index === revenueSeries.length - 1 ? 'font-bold text-navy-900' : 'text-slate-400')}>{item.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-[10px] text-slate-400">{locale === 'ar' ? 'إجمالي الربع: 4.86 مليون ر.ي' : 'Quarter total: 4.86M YER'}</span>
            <Link href="/org/finance" className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline">
              {locale === 'ar' ? 'التفاصيل المالية' : 'Financial details'} <Arrow className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'صحة التشغيل' : 'Operational health'}</h2>
            <div className="mt-3 space-y-3">
              {[
                { label: locale === 'ar' ? 'نسبة الحضور' : 'Show-up rate', value: 96, tone: 'bg-emerald-500' },
                { label: locale === 'ar' ? 'رضا المرضى' : 'Patient satisfaction', value: 94, tone: 'bg-blue-500' },
                { label: locale === 'ar' ? 'الالتزام بالمستندات' : 'Documentation compliance', value: 88, tone: 'bg-navy-800' },
              ].map((metric) => (
                <div key={metric.label}>
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="text-slate-500">{metric.label}</span>
                    <span className="font-bold text-navy-900">{metric.value}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${metric.tone}`} style={{ width: `${metric.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-amber-900"><AlertCircle className="h-4 w-4" /> {locale === 'ar' ? 'يتطلب انتباهك' : 'Needs attention'}</h2>
            <div className="mt-2.5 space-y-1.5 text-[10px] text-amber-900">
              <p className="flex items-center justify-between"><span>{locale === 'ar' ? 'فواتير غير محصلة' : 'Uncollected invoices'}</span><strong>{organizationStats.pendingInvoices}</strong></p>
              <p className="flex items-center justify-between"><span>{locale === 'ar' ? 'تأكيد حضور يدوي' : 'Manual confirmations'}</span><strong>3</strong></p>
              <p className="flex items-center justify-between"><span>{locale === 'ar' ? 'مستندات موظف ناقصة' : 'Staff documents missing'}</span><strong>2</strong></p>
            </div>
            <Link href="/org/finance" className="mt-2.5 flex items-center justify-center gap-1 rounded-lg bg-white py-1.5 text-[9px] font-bold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100">
              {locale === 'ar' ? 'فتح قائمة المهام' : 'Open task list'}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'مواعيد اليوم' : 'Today’s appointments'}</h2>
              <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'الفرع الرئيسي — حدة' : 'Main branch — Hadda'}</p>
            </div>
            <Link href="/org/appointments" className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline">
              {locale === 'ar' ? 'عرض الكل' : 'View all'} <Arrow className="h-3 w-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-start text-[11px]">
              <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الوقت' : 'Time'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                  <th className="hidden px-4 py-2.5 text-start font-semibold sm:table-cell">{locale === 'ar' ? 'الخدمة' : 'Service'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {organizationAppointments.map((appointment) => (
                  <tr key={appointment.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500">{appointment.time}</td>
                    <td className="px-4 py-2.5 font-semibold text-navy-900">{appointment.patient}</td>
                    <td className="px-4 py-2.5 text-slate-500">{appointment.doctor}</td>
                    <td className="hidden px-4 py-2.5 text-slate-500 sm:table-cell">{appointment.service}</td>
                    <td className="px-4 py-2.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', statusTone[appointment.status] ?? 'bg-slate-50 text-slate-500')}>{appointment.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الفروع' : 'Branches'}</h2>
              <Link href="/org/branches" className="text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'إدارة' : 'Manage'}</Link>
            </div>
            <div className="mt-2.5 space-y-2">
              {organizationBranches.map((branch) => (
                <div key={branch.id} className="rounded-xl border border-slate-100 p-2.5">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1 text-[10px] font-bold text-navy-900"><Building2 className="h-3 w-3 text-blue-500" /> {branch.name}</p>
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[7px] font-bold', branch.status === 'نشط' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>{branch.status}</span>
                  </div>
                  <p className="mt-1 text-[8px] text-slate-400">{branch.city} · {branch.doctors} {locale === 'ar' ? 'طبيبًا' : 'doctors'} · {branch.staff} {locale === 'ar' ? 'موظفًا' : 'staff'}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-500"><Star className="h-4 w-4 fill-amber-400" /></span>
              <div>
                <p className="text-sm font-extrabold text-navy-900">4.9</p>
                <p className="text-[9px] text-slate-400">{locale === 'ar' ? '218 تقييمًا موثقًا' : '218 verified reviews'}</p>
              </div>
            </div>
            <div className="mt-2.5 rounded-xl bg-slate-50 p-2.5 text-[9px] leading-4 text-slate-500">
              {locale === 'ar' ? '«الاستقبال منظم والطبيبة شرحت كل شيء بهدوء. التجربة كانت مريحة.»' : '“Reception was organized and the doctor explained everything calmly. A comfortable experience.”'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/org/staff', label: locale === 'ar' ? 'إضافة موظف' : 'Add staff', desc: locale === 'ar' ? 'دعوة واستخدام الأدوار' : 'Invite and assign roles', icon: UserCog, tone: 'bg-blue-50 text-blue-600' },
          { href: '/org/services', label: locale === 'ar' ? 'خدمة جديدة' : 'New service', desc: locale === 'ar' ? 'السعر والمدة والفرع' : 'Price, duration, branch', icon: BriefcaseMedical, tone: 'bg-emerald-50 text-emerald-600' },
          { href: '/org/ads', label: locale === 'ar' ? 'حملة إعلانية' : 'Ad campaign', desc: locale === 'ar' ? 'الوصول لمرضى جدد' : 'Reach new patients', icon: Megaphone, tone: 'bg-amber-50 text-amber-600' },
          { href: '/org/verification', label: locale === 'ar' ? 'حالة الاعتماد' : 'Verification status', desc: locale === 'ar' ? 'موثّق حتى 2027' : 'Verified until 2027', icon: BadgeCheck, tone: 'bg-navy-800 text-white' },
        ].map((action) => (
          <Link key={action.href} href={action.href} className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${action.tone}`}><action.icon className="h-4.5 w-4.5" /></span>
            <div>
              <p className="text-[11px] font-bold text-navy-900">{action.label}</p>
              <p className="mt-0.5 text-[9px] text-slate-400">{action.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أحدث الفواتير' : 'Latest invoices'}</h2>
          <Link href="/org/finance" className="text-[10px] font-bold text-blue-600">{locale === 'ar' ? 'المالية' : 'Finance'}</Link>
        </div>
        <div className="divide-y divide-slate-100">
          {organizationInvoices.map((invoice) => (
            <div key={invoice.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-400"><CircleDollarSign className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold text-navy-900">{invoice.number} · {invoice.patient}</p>
                <p className="text-[8px] text-slate-400">{formatDate(invoice.date, locale, { day: '2-digit', month: 'short' })}</p>
              </div>
              <span className="text-[10px] font-bold text-navy-900">{formatMoney(invoice.total, 'YER', locale)}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold',
                invoice.status === 'مدفوعة' ? 'bg-emerald-50 text-emerald-700' :
                invoice.status === 'جزئية' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600')}>{invoice.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
