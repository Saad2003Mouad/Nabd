import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone, zonedDateKey, zonedDayRange } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function OrgDashboard() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org', 'org:read');
  const now = new Date();
  const todayKey = zonedDateKey(now, organization.timezone);
  const { start, end } = zonedDayRange(todayKey, organization.timezone);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [today, upcoming, patients, doctors, staff, revenue, pendingInvoices, branches, services, waiting, completed] = await Promise.all([
    prisma.appointment.findMany({
      where: { organizationId: organization.id, startAt: { gte: start, lt: end }, status: { notIn: ['CANCELLED', 'RESCHEDULED'] } },
      orderBy: { startAt: 'asc' },
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.appointment.findMany({
      where: { organizationId: organization.id, startAt: { gte: end }, status: { in: ['PENDING', 'CONFIRMED'] } },
      orderBy: { startAt: 'asc' },
      take: 6,
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        branch: { select: { name: true } },
      },
    }),
    prisma.organizationPatient.count({ where: { organizationId: organization.id, status: 'ACTIVE' } }),
    prisma.doctorOrganization.count({ where: { organizationId: organization.id, status: 'ACTIVE' } }),
    prisma.membership.count({ where: { organizationId: organization.id, status: 'ACTIVE' } }),
    prisma.payment.aggregate({ where: { organizationId: organization.id, status: 'SUCCEEDED', paidAt: { gte: monthStart } }, _sum: { amount: true } }),
    prisma.invoice.count({ where: { organizationId: organization.id, status: { in: ['ISSUED', 'PARTIALLY_PAID'] } } }),
    prisma.organizationBranch.count({ where: { organizationId: organization.id, isActive: true } }),
    prisma.organizationService.count({ where: { organizationId: organization.id, isActive: true } }),
    prisma.appointment.count({ where: { organizationId: organization.id, startAt: { gte: start, lt: end }, status: 'CHECKED_IN' } }),
    prisma.appointment.count({ where: { organizationId: organization.id, startAt: { gte: start, lt: end }, status: 'COMPLETED' } }),
  ]);

  const revenueValue = Number(revenue._sum.amount ?? 0);
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'لوحة المؤسسة' : 'Organization dashboard'}
        subtitle={`${organization.name}${organization.city ? ` · ${organization.city}` : ''} — ${ar ? 'بيانات مباشرة من قاعدة البيانات' : 'live data from the database'}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/org/appointments" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white">
              <CalendarDays className="h-4 w-4" /> {ar ? 'المواعيد' : 'Appointments'}
            </Link>
            <Link href="/org/queue" className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
              <Clock className="h-4 w-4" /> {ar ? 'قائمة الانتظار' : 'Queue'}
            </Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'مواعيد اليوم' : "Today's appointments"} value={today.length} hint={`${completed} ${ar ? 'مكتمل' : 'completed'} · ${waiting} ${ar ? 'بالانتظار' : 'waiting'}`} tone="blue" icon={<CalendarDays className="h-4 w-4" />} />
        <StatCard label={ar ? 'المرضى النشطون' : 'Active patients'} value={patients} hint={`${staff} ${ar ? 'موظف' : 'staff'} · ${doctors} ${ar ? 'طبيب' : 'doctors'}`} tone="violet" icon={<Users className="h-4 w-4" />} />
        <StatCard label={ar ? 'إيراد الشهر' : 'Revenue this month'} value={new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency: organization.currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(revenueValue)} hint={ar ? 'مدفوعات مسجلة يدويًا' : 'Manually recorded payments'} tone="emerald" icon={<Wallet className="h-4 w-4" />} />
        <StatCard label={ar ? 'فواتير معلقة' : 'Open invoices'} value={pendingInvoices} hint={`${branches} ${ar ? 'فرع' : 'branches'} · ${services} ${ar ? 'خدمة' : 'services'}`} tone={pendingInvoices ? 'amber' : 'slate'} icon={<CreditCard className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title={ar ? `جدول اليوم (${today.length})` : `Today's schedule (${today.length})`}
          action={<Link href="/org/appointments" className="text-[10px] font-bold text-blue-600">{ar ? 'كل المواعيد' : 'All appointments'}</Link>}
        >
          {today.length ? (
            <div className="space-y-2">
              {today.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3">
                  <div className="w-14 shrink-0 rounded-lg bg-slate-50 py-1.5 text-center">
                    <p className="text-[11px] font-extrabold tabular-nums text-navy-900">{formatTimeInZone(item.startAt, organization.timezone, locale)}</p>
                    <p className="text-[8px] text-slate-400">{item.branch.name}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-navy-900">{item.organizationPatient.patientProfile.user.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{item.doctorProfile.user.name}</span>
                      <span>{item.service.name}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} locale={locale} />
                    <Link href="/org/queue" className="text-[9px] font-bold text-blue-600">{ar ? 'الطابور' : 'Queue'}</Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title={ar ? 'لا مواعيد اليوم' : 'No appointments today'} body={ar ? 'تظهر هنا المواعيد المحجوزة عبر المنصة.' : 'Bookings made through the platform appear here.'} />
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title={ar ? 'مواعيد قادمة' : 'Coming up'}>
            {upcoming.length ? (
              <div className="space-y-2">
                {upcoming.map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5 rounded-xl border border-slate-100 p-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><CalendarDays className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold text-navy-900">{item.organizationPatient.patientProfile.user.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">{formatDateInZone(item.startAt, organization.timezone, locale)} · {formatTimeInZone(item.startAt, organization.timezone, locale)}</p>
                      <p className="mt-0.5 truncate text-[8px] text-slate-400">{item.doctorProfile.user.name} · {item.branch.name}</p>
                    </div>
                    <StatusBadge status={item.status} locale={locale} />
                  </div>
                ))}
              </div>
            ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد قادمة' : 'Nothing upcoming'}</p>}
          </Panel>

          <Panel title={ar ? 'روابط سريعة' : 'Quick links'}>
            <div className="grid gap-2">
              {[
                { href: '/org/finance', icon: Wallet, label: ar ? 'الفواتير والمدفوعات اليدوية' : 'Invoices & manual payments', tone: 'bg-emerald-50 text-emerald-600' },
                { href: '/org/services', icon: Building2, label: ar ? `الخدمات (${services})` : `Services (${services})`, tone: 'bg-blue-50 text-blue-600' },
                { href: '/org/branches', icon: Building2, label: ar ? `الفروع (${branches})` : `Branches (${branches})`, tone: 'bg-violet-50 text-violet-600' },
                { href: '/org/staff', icon: Users, label: ar ? `الفريق (${staff})` : `Team (${staff})`, tone: 'bg-amber-50 text-amber-600' },
              ].map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5 transition hover:border-blue-200 hover:bg-blue-50/30">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                  <span className="flex-1 text-[10px] font-bold text-navy-900">{item.label}</span>
                  <Arrow className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] text-slate-500">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
        {ar
          ? 'الدفع الإلكتروني غير مفعّل. كل المدفوعات المعروضة سُجلت يدويًا من فريق المؤسسة.'
          : 'Online payments are disabled. Every payment shown was recorded manually by the organization team.'}
      </div>
    </div>
  );
}
