import Link from 'next/link';
import {
  Activity,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Database,
  HardDrive,
  LifeBuoy,
  Megaphone,
  ServerCog,
  ShieldCheck,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react';
import { hasPlatformPermission, type AuthenticatedUser } from '@nabd/auth';
import { prisma } from '@nabd/db';
import { formatDateInZone, zonedDateKey, zonedDayRange } from '@nabd/core';
import { getPlatformStatus } from '@/lib/platform-status';
import { getLocale, type Locale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function AdminDashboard() {
  const locale = await getLocale();
  const admin = await requireAdmin('/admin', 'platform:read');

  try {
    return await AdminDashboardContent({ locale, admin });
  } catch (error) {
    // Keep the portal usable even if one dashboard query fails, and expose the
    // real reason to a platform super-admin instead of a generic Next.js 500.
    console.error('[admin-dashboard] failed to render', error);
    return (
      <AdminDashboardError
        locale={locale}
        message={error instanceof Error ? error.message : String(error)}
        showDetails={hasPlatformPermission(admin, 'security:read')}
      />
    );
  }
}

function AdminDashboardError({
  locale,
  message,
  showDetails,
}: {
  locale: Locale;
  message: string;
  showDetails: boolean;
}) {
  const ar = locale === 'ar';
  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'لوحة المنصة' : 'Platform dashboard'}
        subtitle={ar ? 'تعذر تحميل أرقام لوحة الإدارة من قاعدة البيانات.' : 'The admin dashboard figures could not be loaded from the database.'}
        action={
          <Link href="/admin" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white">
            {ar ? 'إعادة المحاولة' : 'Try again'}
          </Link>
        }
      />
      <Panel title={ar ? 'تفاصيل الخطأ' : 'Error details'}>
        <p className="text-[11px] leading-6 text-slate-600">
          {ar
            ? 'بقية صفحات الإدارة تعمل. هذه الصفحة فقط فشلت أثناء تنفيذ استعلاماتها. أبلغ فريق التشغيل بالرسالة التالية.'
            : 'The rest of the admin pages still work. Only this dashboard failed while running its queries. Share the message below with the operations team.'}
        </p>
        {showDetails ? (
          <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-slate-950 p-3 text-[10px] leading-5 text-emerald-200" dir="ltr">
            {message}
          </pre>
        ) : null}
      </Panel>
    </div>
  );
}

async function AdminDashboardContent({ locale, admin }: { locale: Locale; admin: AuthenticatedUser }) {
  const ar = locale === 'ar';
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
  const todayKey = zonedDateKey(now, 'Asia/Aden');
  const { start, end } = zonedDayRange(todayKey, 'Asia/Aden');

  const [
    organizations,
    pendingOrganizations,
    doctors,
    pendingDoctors,
    users,
    appointments,
    todayAppointments,
    payments,
    openInvoices,
    subscriptions,
    openTickets,
    activeAds,
    audit,
    appointmentGroups,
    pendingOrgRows,
    pendingDoctorRows,
    platform,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } } }),
    prisma.doctorProfile.count(),
    prisma.doctorProfile.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
    prisma.user.count(),
    prisma.appointment.count(),
    prisma.appointment.count({ where: { startAt: { gte: start, lt: end }, status: { notIn: ['CANCELLED', 'RESCHEDULED'] } } }),
    prisma.payment.aggregate({ where: { status: 'SUCCEEDED', paidAt: { gte: since } }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.invoice.aggregate({ where: { status: { in: ['ISSUED', 'PARTIALLY_PAID'] } }, _sum: { total: true }, _count: { _all: true } }),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING'] } } }),
    prisma.adCampaign.count({ where: { status: 'ACTIVE' } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { actor: { select: { name: true } }, organization: { select: { name: true } } },
    }),
    prisma.appointment.groupBy({
      by: ['organizationId'],
      where: { startAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.organization.findMany({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
      orderBy: { createdAt: 'asc' },
      take: 5,
      include: { _count: { select: { verificationDocuments: true, branches: true } } },
    }),
    prisma.doctorProfile.findMany({
      where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      orderBy: { createdAt: 'asc' },
      take: 5,
      include: { user: { select: { name: true } }, _count: { select: { verificationDocuments: true } } },
    }),
    getPlatformStatus(),
  ]);

  const topGroups = appointmentGroups.sort((a, b) => b._count._all - a._count._all).slice(0, 5);
  const topOrganizations = await prisma.organization.findMany({
    where: { id: { in: topGroups.map((row) => row.organizationId) } },
    select: { id: true, name: true, city: true, status: true },
  });
  const topRows = topGroups.map((group) => ({
    organization: topOrganizations.find((row) => row.id === group.organizationId),
    count: group._count._all,
  }));

  const currency = 'YER';
  const money = (value: number) =>
    new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(value);

  const featureRows = [
    { name: ar ? 'قاعدة البيانات' : 'Database', ok: platform.database === 'up', value: platform.database === 'up' ? (ar ? 'متصلة' : 'Connected') : platform.reachable ? (ar ? 'متوقفة' : 'Down') : (ar ? 'غير معروفة' : 'Unknown') },
    { name: 'API', ok: platform.reachable, value: platform.reachable ? `v${platform.version ?? '—'}` : (ar ? 'غير متاحة من الخادم' : 'Unreachable from server') },
    { name: ar ? 'التخزين المشفر' : 'Secure storage', ok: platform.features.secureStorage, value: platform.features.secureStorage ? (ar ? 'مهيأ' : 'Configured') : (ar ? 'غير مهيأ' : 'Not configured') },
    { name: ar ? 'المدفوعات الإلكترونية' : 'Online payments', ok: platform.features.payments, value: platform.features.payments ? (ar ? 'مفعّلة' : 'Enabled') : (ar ? 'معطّلة' : 'Disabled') },
    { name: 'AI', ok: Boolean(platform.ai?.enabled), value: platform.ai?.enabled ? platform.ai.model : (ar ? 'وضع الاسترجاع فقط' : 'Grounded mode only') },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'لوحة المنصة' : 'Platform dashboard'}
        subtitle={ar ? `${new Intl.DateTimeFormat('ar-YE', { weekday: 'long', day: 'numeric', month: 'long', numberingSystem: 'latn' }).format(now)} — صحة المنصة وطوابير الاعتماد والأرقام الحقيقية.` : `${new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)} — platform health, verification queues, and real figures.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/verification" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white">
              <BadgeCheck className="h-4 w-4" /> {ar ? 'طابور الاعتماد' : 'Verification queue'}
              <span className="rounded-full bg-white/20 px-1.5 text-[8px]">{pendingOrganizations + pendingDoctors}</span>
            </Link>
            <Link href="/admin/audit" className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
              <ShieldCheck className="h-4 w-4" /> {ar ? 'سجل التدقيق' : 'Audit log'}
            </Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label={ar ? 'المؤسسات' : 'Organizations'} value={organizations} hint={`${pendingOrganizations} ${ar ? 'قيد المراجعة' : 'pending review'}`} tone="blue" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'الأطباء' : 'Doctors'} value={doctors} hint={`${pendingDoctors} ${ar ? 'قيد المراجعة' : 'pending review'}`} tone="violet" icon={<Stethoscope className="h-4 w-4" />} />
        <StatCard label={ar ? 'المستخدمون' : 'Users'} value={users} hint={`${subscriptions} ${ar ? 'اشتراك نشط' : 'active subscriptions'}`} tone="slate" icon={<Users className="h-4 w-4" />} />
        <StatCard label={ar ? 'المواعيد' : 'Appointments'} value={appointments} hint={`${todayAppointments} ${ar ? 'اليوم' : 'today'}`} tone="amber" icon={<CalendarDays className="h-4 w-4" />} />
        <StatCard label={ar ? 'مدفوعات مسجلة (30 يوم)' : 'Recorded payments (30d)'} value={money(Number(payments._sum.amount ?? 0))} hint={`${payments._count._all} ${ar ? 'دفعة يدوية' : 'manual payments'}`} tone="emerald" icon={<Wallet className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.55fr]">
        <Panel
          title={ar ? 'أحدث النشاط' : 'Recent activity'}
          action={<Link href="/admin/audit" className="text-[10px] font-bold text-blue-600">{ar ? 'كل السجل' : 'Full log'}</Link>}
        >
          {audit.length ? (
            <div className="divide-y divide-slate-100">
              {audit.map((event) => (
                <div key={event.id} className="flex items-start gap-2 py-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{event.action.replaceAll('_', ' ').replaceAll('.', ' · ')}</p>
                    <p className="truncate text-[8px] text-slate-400">
                      {event.actor?.name ?? (ar ? 'النظام' : 'System')} · {event.entity}{event.organization ? ` · ${event.organization.name}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-[8px] text-slate-400">{formatDateInZone(event.createdAt, 'Asia/Aden', locale)}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={ar ? 'لا أحداث بعد' : 'No events yet'} />
          )}
        </Panel>

        <Panel title={ar ? 'صحة المنصة' : 'Platform health'}>
          <div className="space-y-1.5">
            {featureRows.map((row) => (
              <div key={row.name} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                <span className={`h-1.5 w-1.5 rounded-full ${row.ok ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                <span className="flex-1 text-[9px] font-semibold text-navy-900">{row.name}</span>
                <span className="text-right text-[8px] text-slate-400">{row.value}</span>
              </div>
            ))}
          </div>
          {!platform.reachable ? (
            <p className="mt-2 rounded-lg border border-amber-100 bg-amber-50 px-2.5 py-2 text-[8px] leading-4 text-amber-800">
              {ar ? 'تعذر الوصول إلى API من خادم الويب. تحقق من NABD_API_URL.' : 'The web server could not reach the API. Check NABD_API_URL.'}
            </p>
          ) : null}
          <div className="mt-2 flex items-center gap-1 text-[8px] text-slate-400">
            <Activity className="h-3 w-3 text-emerald-500" /> {ar ? `آخر فحص: ${new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { hour: '2-digit', minute: '2-digit', numberingSystem: 'latn' }).format(now)}` : `Checked ${new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(now)}`}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={ar ? 'طلبات المؤسسات' : 'Organization applications'} action={<Link href="/admin/verification" className="text-[10px] font-bold text-blue-600">{ar ? 'الكل' : 'All'}</Link>}>
          {pendingOrgRows.length ? (
            <div className="space-y-2">
              {pendingOrgRows.map((organization) => (
                <div key={organization.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 p-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-400"><Building2 className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{organization.name}</p>
                    <p className="text-[8px] text-slate-400">{organization.type.replaceAll('_', ' ')} · {organization.city ?? '—'} · {organization._count.verificationDocuments} {ar ? 'مستندات' : 'docs'}</p>
                  </div>
                  <StatusBadge status={organization.status} locale={locale} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title={ar ? 'لا طلبات معلقة' : 'No pending applications'} />
          )}
        </Panel>

        <Panel title={ar ? 'طلبات الأطباء' : 'Doctor applications'} action={<Link href="/admin/verification?tab=doctors" className="text-[10px] font-bold text-blue-600">{ar ? 'الكل' : 'All'}</Link>}>
          {pendingDoctorRows.length ? (
            <div className="space-y-2">
              {pendingDoctorRows.map((doctor) => (
                <div key={doctor.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 p-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-400"><Stethoscope className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{doctor.user.name}</p>
                    <p className="text-[8px] text-slate-400">{doctor.licenseNumber ?? '—'} · {doctor._count.verificationDocuments} {ar ? 'مستندات' : 'docs'}</p>
                  </div>
                  <StatusBadge status={doctor.verificationStatus} locale={locale} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title={ar ? 'لا طلبات معلقة' : 'No pending applications'} />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel title={ar ? 'أنشط المؤسسات (30 يومًا)' : 'Most active organizations (30 days)'}>
          {topRows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-start text-[10px]">
                <thead className="bg-slate-50 text-[8px] font-bold uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-start">{ar ? 'المؤسسة' : 'Organization'}</th>
                    <th className="px-3 py-2 text-start">{ar ? 'المواعيد' : 'Appointments'}</th>
                    <th className="px-3 py-2 text-start">{ar ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {topRows.map((row, index) => (
                    <tr key={row.organization?.id ?? index} className="border-t border-slate-100">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="grid h-6 w-6 place-items-center rounded-md bg-blue-50 text-[8px] font-bold text-navy-800">{index + 1}</span>
                          <div>
                            <p className="font-bold text-navy-900">{row.organization?.name ?? '—'}</p>
                            <p className="text-[8px] text-slate-400">{row.organization?.city ?? '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-navy-900">{row.count}</td>
                      <td className="px-3 py-2.5">{row.organization ? <StatusBadge status={row.organization.status} locale={locale} /> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title={ar ? 'لا مواعيد في الفترة' : 'No appointments in this period'} />
          )}
        </Panel>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {[
            { href: '/admin/support', label: ar ? 'الدعم' : 'Support', value: `${openTickets} ${ar ? 'تذكرة مفتوحة' : 'open tickets'}`, icon: LifeBuoy, tone: 'bg-emerald-50 text-emerald-600' },
            { href: '/admin/ads', label: ar ? 'الإعلانات' : 'Ads', value: `${activeAds} ${ar ? 'حملة نشطة' : 'active campaigns'}`, icon: Megaphone, tone: 'bg-amber-50 text-amber-600' },
            { href: '/admin/subscriptions', label: ar ? 'الاشتراكات' : 'Subscriptions', value: `${subscriptions} ${ar ? 'نشط' : 'active'}`, icon: CircleDollarSign, tone: 'bg-blue-50 text-blue-600' },
            { href: '/admin/security', label: ar ? 'الأمان' : 'Security', value: platform.features.secureStorage ? (ar ? 'تخزين مهيأ' : 'Storage configured') : (ar ? 'تخزين غير مهيأ' : 'Storage not configured'), icon: ShieldCheck, tone: 'bg-navy-800 text-white' },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-blue-300 hover:shadow-sm">
              <span className={`grid h-9 w-9 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-4 w-4" /></span>
              <div><p className="text-[11px] font-bold text-navy-900">{item.label}</p><p className="text-[8px] text-slate-400">{item.value}</p></div>
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[9px] text-slate-500">
        <ServerCog className="h-3.5 w-3.5 text-blue-500" />
        {ar ? `مرحبًا ${admin.name} — هذه الأرقام مباشرة من قاعدة البيانات.` : `Signed in as ${admin.name} — these figures come straight from the database.`}
        <span className="ms-auto flex flex-wrap items-center gap-3 text-slate-400">
          <span className="flex items-center gap-1"><Database className="h-3 w-3" /> {platform.database === 'up' ? 'Postgres up' : 'Postgres —'}</span>
          <span className="flex items-center gap-1"><HardDrive className="h-3 w-3" /> Storage {platform.features.secureStorage ? 'on' : 'off'}</span>
          <span className="flex items-center gap-1"><Activity className="h-3 w-3" /> AI {platform.ai?.enabled ? platform.ai.model : 'grounded'}</span>
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {openInvoices._count._all} {ar ? 'فاتورة مفتوحة' : 'open invoices'}</span>
        </span>
      </div>
    </div>
  );
}
