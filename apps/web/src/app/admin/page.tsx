import Link from 'next/link';
import {
  Building2, Stethoscope, Users, CalendarDays, Wallet, TrendingUp, ArrowLeft, ArrowRight,
  BadgeCheck, Clock, AlertTriangle, Activity, ServerCog, Database, HardDrive, ShieldCheck,
  ChevronLeft, ChevronRight, CircleDollarSign, LifeBuoy, Megaphone,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { adminStats, adminOrganizations, adminDoctors, adminAudit } from '@/lib/demo-data';
import { formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const gmvSeries = [
  { label: 'يوليو', value: 118 }, { label: 'أغسطس', value: 132 }, { label: 'سبتمبر', value: 128 },
  { label: 'أكتوبر', value: 154 }, { label: 'نوفمبر', value: 168 }, { label: 'ديسمبر', value: 142 },
];

const topOrganizations = [
  { name: 'مركز نبض الطبي', city: 'صنعاء', appointments: 2840, gmv: 22600000, growth: '+12%' },
  { name: 'مستشفى راحة', city: 'صنعاء', appointments: 2210, gmv: 19400000, growth: '+8%' },
  { name: 'عيادة السلام التخصصية', city: 'عدن', appointments: 1180, gmv: 9800000, growth: '+15%' },
  { name: 'مختبر أمين الطبي', city: 'تعز', appointments: 940, gmv: 4100000, growth: '+4%' },
];

const services = [
  { name: 'API', status: 'operational', latency: '84ms' },
  { name: 'Database', status: 'operational', latency: '12ms' },
  { name: 'Web', status: 'operational', latency: '—' },
  { name: 'Storage', status: 'not-configured', latency: '—' },
  { name: 'AI', status: 'disabled', latency: '—' },
];

export default async function AdminDashboard() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const pendingOrgs = adminOrganizations.filter((organization) => organization.status !== 'APPROVED');
  const pendingDoctors = adminDoctors.filter((doctor) => doctor.status !== 'APPROVED');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-400">{new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'لوحة المنصة' : 'Platform dashboard'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'صحة المنصة، طوابير الاعتماد، ومؤشرات النمو.' : 'Platform health, verification queues, and growth indicators.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/verification" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <BadgeCheck className="h-4 w-4" /> {locale === 'ar' ? 'طابور الاعتماد' : 'Verification queue'}
            <span className="rounded-full bg-white/20 px-1.5 text-[8px]">{pendingOrgs.length + pendingDoctors.length}</span>
          </Link>
          <Link href="/admin/audit" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
            <ShieldCheck className="h-4 w-4" /> {locale === 'ar' ? 'سجل التدقيق' : 'Audit log'}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: locale === 'ar' ? 'المؤسسات' : 'Organizations', value: formatNumber(adminStats.organizations, locale), sub: `+${adminStats.pendingOrganizations} ${locale === 'ar' ? 'قيد المراجعة' : 'pending'}`, icon: Building2, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'الأطباء' : 'Doctors', value: formatNumber(adminStats.doctors, locale), sub: `+${adminStats.pendingDoctors} ${locale === 'ar' ? 'قيد المراجعة' : 'pending'}`, icon: Stethoscope, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'المستخدمون' : 'Users', value: formatNumber(adminStats.users, locale), sub: '+6.2%', icon: Users, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'المواعيد' : 'Appointments', value: formatNumber(adminStats.appointments, locale), sub: '+9.1%', icon: CalendarDays, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'إجمالي التعاملات' : 'GMV', value: formatMoney(adminStats.gmv, 'YER', locale), sub: '+11.4%', icon: Wallet, tone: 'bg-navy-800 text-white' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <p className="mt-3 truncate text-lg font-extrabold text-navy-900">{stat.value}</p>
            <div className="flex items-center justify-between gap-1">
              <p className="text-[9px] text-slate-400">{stat.label}</p>
              <span className="text-[8px] font-bold text-emerald-600">{stat.sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.55fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'نمو التعاملات' : 'GMV growth'}</h2>
              <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'آخر 6 أشهر · بالمليون ر.ي' : 'Last 6 months · millions YER'}</p>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[8px] font-bold text-emerald-700">
              <TrendingUp className="h-3 w-3" /> +11.4% {locale === 'ar' ? 'شهريًا' : 'MoM'}
            </div>
          </div>
          <div className="mt-5 flex h-48 items-end gap-3">
            {gmvSeries.map((month, index) => (
              <div key={month.label} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[8px] font-bold text-slate-400">{month.value}M</span>
                <div className={cn('w-full rounded-t-lg transition hover:opacity-80', index === gmvSeries.length - 2 ? 'bg-navy-800' : 'bg-blue-100')} style={{ height: `${(month.value / 168) * 100}%` }} />
                <span className={cn('text-[8px]', index === gmvSeries.length - 1 ? 'font-bold text-navy-900' : 'text-slate-400')}>{month.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Activity className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'صحة المنصة' : 'Platform health'}</h2>
          <p className="mt-0.5 text-[8px] text-slate-400">{locale === 'ar' ? 'آخر 30 يومًا · التوفر' : 'Last 30 days · uptime'} {adminStats.uptime}%</p>
          <div className="mt-2.5 space-y-1.5">
            {services.map((service) => (
              <div key={service.name} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                <span className={cn('h-1.5 w-1.5 rounded-full', service.status === 'operational' ? 'bg-emerald-500' : service.status === 'not-configured' ? 'bg-amber-400' : 'bg-slate-300')} />
                <span className="flex-1 text-[9px] font-semibold text-navy-900">{service.name}</span>
                <span className="text-[8px] text-slate-400">
                  {service.status === 'operational' ? service.latency : service.status === 'not-configured' ? (locale === 'ar' ? 'غير مهيأ' : 'Not configured') : (locale === 'ar' ? 'معطّل' : 'Disabled')}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-2.5 py-2 text-[8px] leading-4 text-amber-800">
            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {locale === 'ar' ? 'التخزين المشفر وAI معطّلان حتى ضبط المفاتيح.' : 'Encrypted storage and AI are off until keys are configured.'}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Building2 className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'طلبات المؤسسات' : 'Organization applications'}</h2>
            <Link href="/admin/verification" className="flex items-center gap-1 text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'الكل' : 'All'} <Arrow className="h-3 w-3" /></Link>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingOrgs.slice(0, 4).map((organization) => (
              <div key={organization.id} className="flex items-center gap-2.5 px-5 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-400"><Building2 className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-bold text-navy-900">{organization.name}</p>
                  <p className="text-[8px] text-slate-400">{organization.type} · {organization.city} · {organization.docs} {locale === 'ar' ? 'مستندات' : 'docs'}</p>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 text-[7px] font-bold', organization.status === 'UNDER_REVIEW' ? 'bg-blue-50 text-blue-700' : organization.status === 'SUBMITTED' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700')}>
                  {organization.status === 'UNDER_REVIEW' ? (locale === 'ar' ? 'قيد المراجعة' : 'Review') : organization.status === 'SUBMITTED' ? (locale === 'ar' ? 'جديد' : 'New') : (locale === 'ar' ? 'معلومات ناقصة' : 'Info needed')}
                </span>
                <span className="hidden text-[8px] text-slate-400 sm:block">{organization.submitted}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Stethoscope className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'طلبات الأطباء' : 'Doctor applications'}</h2>
            <Link href="/admin/verification?tab=doctors" className="flex items-center gap-1 text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'الكل' : 'All'} <Arrow className="h-3 w-3" /></Link>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingDoctors.map((doctor) => (
              <div key={doctor.id} className="flex items-center gap-2.5 px-5 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-400"><Stethoscope className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-bold text-navy-900">{doctor.name}</p>
                  <p className="text-[8px] text-slate-400">{doctor.specialty} · {doctor.license} · {doctor.docs} {locale === 'ar' ? 'مستندات' : 'docs'}</p>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 text-[7px] font-bold', doctor.status === 'UNDER_REVIEW' ? 'bg-blue-50 text-blue-700' : doctor.status === 'SUBMITTED' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700')}>
                  {doctor.status === 'UNDER_REVIEW' ? (locale === 'ar' ? 'قيد المراجعة' : 'Review') : doctor.status === 'SUBMITTED' ? (locale === 'ar' ? 'جديد' : 'New') : (locale === 'ar' ? 'معلومات ناقصة' : 'Info needed')}
                </span>
                <span className="hidden text-[8px] text-slate-400 sm:block">{doctor.submitted}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أفضل المؤسسات' : 'Top organizations'}</h2>
            <span className="text-[8px] text-slate-400">{locale === 'ar' ? 'هذا الشهر' : 'This month'}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-start text-[11px]">
              <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المواعيد' : 'Appointments'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">GMV</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'النمو' : 'Growth'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topOrganizations.map((organization, index) => (
                  <tr key={organization.name} className="hover:bg-slate-50/50">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-[8px] font-bold text-navy-800">{index + 1}</span>
                        <div><p className="font-bold text-navy-900">{organization.name}</p><p className="text-[8px] text-slate-400">{organization.city}</p></div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{formatNumber(organization.appointments, locale)}</td>
                    <td className="px-4 py-2.5 font-semibold text-navy-900">{formatMoney(organization.gmv, 'YER', locale)}</td>
                    <td className="px-4 py-2.5"><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-700">{organization.growth}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><ScrollTextIcon /> {locale === 'ar' ? 'آخر الأحداث' : 'Recent activity'}</h2>
            <Link href="/admin/audit" className="text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'السجل' : 'Log'}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {adminAudit.slice(0, 4).map((entry) => (
              <div key={entry.id} className="flex items-start gap-2 px-4 py-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[9px] font-bold text-navy-900">{entry.action}</p>
                  <p className="truncate text-[8px] text-slate-400">{entry.actor} · {entry.entity}</p>
                </div>
                <span className="shrink-0 text-[7px] text-slate-400">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/admin/subscriptions', label: locale === 'ar' ? 'الاشتراكات' : 'Subscriptions', value: `${adminStats.subscriptions} ${locale === 'ar' ? 'نشط' : 'active'}`, icon: CircleDollarSign, tone: 'bg-blue-50 text-blue-600' },
          { href: '/admin/ads', label: locale === 'ar' ? 'الإعلانات' : 'Ads', value: `${adminStats.activeAds} ${locale === 'ar' ? 'حملة نشطة' : 'active campaigns'}`, icon: Megaphone, tone: 'bg-amber-50 text-amber-600' },
          { href: '/admin/support', label: locale === 'ar' ? 'الدعم' : 'Support', value: locale === 'ar' ? '3 تذاكر مفتوحة' : '3 open tickets', icon: LifeBuoy, tone: 'bg-emerald-50 text-emerald-600' },
          { href: '/admin/security', label: locale === 'ar' ? 'الأمان' : 'Security', value: locale === 'ar' ? 'لا حوادث' : 'No incidents', icon: ShieldCheck, tone: 'bg-navy-800 text-white' },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.tone}`}><item.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-[11px] font-bold text-navy-900">{item.label}</p><p className="text-[8px] text-slate-400">{item.value}</p></div>
            <ChevronLeft className={cn('ms-auto h-4 w-4 text-slate-300', locale === 'en' && 'rotate-180')} />
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-400">
        <ServerCog className="h-3.5 w-3.5 text-blue-500" />
        {locale === 'ar' ? 'هذه النسخة تعمل ببيانات تجريبية. اربط قاعدة البيانات ونفّذ التهجير قبل الاستخدام الإنتاجي.' : 'This build runs on demo data. Connect the database and run migrations before production use.'}
        <span className="ms-auto flex items-center gap-3">
          <span className="flex items-center gap-1"><Database className="h-3 w-3" /> Postgres</span>
          <span className="flex items-center gap-1"><HardDrive className="h-3 w-3" /> Storage: —</span>
        </span>
      </div>
    </div>
  );
}

function ScrollTextIcon() {
  return <ShieldCheck className="h-4 w-4 text-blue-500" />;
}
