import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Stethoscope,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, zonedDateKey } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

export default async function OrgReportsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/reports');

  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60_000);

  const [appointments, recentAppointments, payments, outstanding, newPatients, patientTotal] = await Promise.all([
    prisma.appointment.findMany({
      where: { organizationId: organization.id, startAt: { gte: since, lt: now } },
      select: {
        id: true,
        status: true,
        startAt: true,
        doctorProfile: { select: { id: true, user: { select: { name: true } }, specialties: true } },
        service: { select: { id: true, name: true, price: true } },
      },
      take: 4000,
    }),
    prisma.appointment.findMany({
      where: { organizationId: organization.id, startAt: { gte: weekAgo } },
      select: { startAt: true },
      take: 1000,
    }),
    prisma.payment.aggregate({
      where: { organizationId: organization.id, status: 'SUCCEEDED', paidAt: { gte: since } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.invoice.aggregate({
      where: { organizationId: organization.id, status: { in: ['ISSUED', 'PARTIALLY_PAID'] } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.organizationPatient.count({ where: { organizationId: organization.id, createdAt: { gte: since } } }),
    prisma.organizationPatient.count({ where: { organizationId: organization.id, status: 'ACTIVE' } }),
  ]);

  const completed = appointments.filter((item) => item.status === 'COMPLETED').length;
  const cancelled = appointments.filter((item) => item.status === 'CANCELLED').length;
  const noShow = appointments.filter((item) => item.status === 'NO_SHOW').length;
  const attended = completed + noShow;
  const attendanceRate = attended ? Math.round((completed / attended) * 100) : null;

  const revenue = Number(payments._sum.amount ?? 0);
  const outstandingTotal = Number(outstanding._sum.total ?? 0);
  const currency = organization.currency;

  const money = (value: number) =>
    new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', {
      style: 'currency',
      currency,
      numberingSystem: 'latn',
      maximumFractionDigits: 0,
    }).format(value);

  // Appointments by day (organization time zone), last 7 days.
  const dayBuckets = new Map<string, number>();
  const dayLabels = new Map<string, string>();
  for (let index = 6; index >= 0; index -= 1) {
    const day = new Date(now.getTime() - index * 24 * 60 * 60_000);
    const key = zonedDateKey(day, organization.timezone);
    dayBuckets.set(key, 0);
    dayLabels.set(key, new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { timeZone: organization.timezone, weekday: 'short', numberingSystem: 'latn' }).format(day));
  }
  for (const appointment of recentAppointments) {
    const key = zonedDateKey(appointment.startAt, organization.timezone);
    if (dayBuckets.has(key)) dayBuckets.set(key, (dayBuckets.get(key) ?? 0) + 1);
  }
  const maxDay = Math.max(1, ...dayBuckets.values());

  const doctorMap = new Map<string, { name: string; specialty: string; visits: number; value: number }>();
  for (const appointment of appointments) {
    if (appointment.status !== 'COMPLETED') continue;
    const current = doctorMap.get(appointment.doctorProfile.id) ?? {
      name: appointment.doctorProfile.user.name,
      specialty: appointment.doctorProfile.specialties[0] ?? '',
      visits: 0,
      value: 0,
    };
    current.visits += 1;
    current.value += Number(appointment.service.price ?? 0);
    doctorMap.set(appointment.doctorProfile.id, current);
  }
  const doctors = [...doctorMap.values()].sort((a, b) => b.visits - a.visits).slice(0, 6);

  const serviceMap = new Map<string, { name: string; count: number }>();
  for (const appointment of appointments) {
    const current = serviceMap.get(appointment.service.id) ?? { name: appointment.service.name, count: 0 };
    current.count += 1;
    serviceMap.set(appointment.service.id, current);
  }
  const services = [...serviceMap.values()].sort((a, b) => b.count - a.count);
  const serviceTotal = services.reduce((total, service) => total + service.count, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'التقارير والتحليلات' : 'Reports & analytics'}
        subtitle={
          ar
            ? `${organization.name} — أرقام حقيقية من قاعدة البيانات لآخر 30 يومًا.`
            : `${organization.name} — real figures from the database for the last 30 days.`
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'زيارات مكتملة' : 'Completed visits'} value={completed} hint={`${appointments.length} ${ar ? 'موعد في الفترة' : 'appointments in period'}`} tone="emerald" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'مرضى جدد' : 'New patients'} value={newPatients} hint={`${patientTotal} ${ar ? 'ملف نشط' : 'active files'}`} tone="blue" icon={<Users className="h-4 w-4" />} />
        <StatCard label={ar ? 'نسبة الحضور' : 'Attendance rate'} value={attendanceRate === null ? '—' : `${attendanceRate}%`} hint={`${completed} ${ar ? 'حضر' : 'attended'} · ${noShow} ${ar ? 'لم يحضر' : 'no-show'}`} tone={attendanceRate !== null && attendanceRate < 75 ? 'amber' : 'violet'} icon={<TrendingUp className="h-4 w-4" />} />
        <StatCard label={ar ? 'مدفوعات مسجلة' : 'Recorded payments'} value={money(revenue)} hint={`${payments._count._all} ${ar ? 'دفعة يدوية' : 'manual payments'}`} tone="emerald" icon={<Wallet className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel title={ar ? 'المواعيد حسب اليوم (آخر 7 أيام)' : 'Appointments by day (last 7 days)'}>
          <div className="flex h-44 items-end gap-3">
            {[...dayBuckets.entries()].map(([key, count]) => (
              <div key={key} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[8px] font-bold text-slate-400">{count}</span>
                <div className="w-full rounded-t-lg bg-blue-100 transition hover:bg-blue-200" style={{ height: `${Math.max(3, (count / maxDay) * 100)}%` }} />
                <span className="text-[8px] text-slate-400">{dayLabels.get(key)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[8px] text-slate-400">{ar ? 'تُحسب الأيام بتوقيت المؤسسة.' : "Days are computed in the organization's time zone."}</p>
        </Panel>

        <Panel title={ar ? 'ملخص الحالة' : 'Status summary'}>
          <div className="space-y-2 text-[10px]">
            {[
              { label: ar ? 'مكتملة' : 'Completed', value: completed, tone: 'bg-emerald-500' },
              { label: ar ? 'ملغاة' : 'Cancelled', value: cancelled, tone: 'bg-rose-400' },
              { label: ar ? 'لم يحضر' : 'No-show', value: noShow, tone: 'bg-amber-400' },
              { label: ar ? 'قادمة/مؤكدة' : 'Upcoming/confirmed', value: appointments.filter((item) => ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(item.status)).length, tone: 'bg-blue-400' },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${row.tone}`} />
                <span className="flex-1 text-slate-500">{row.label}</span>
                <span className="font-extrabold text-navy-900">{row.value}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <p className="text-[8px] text-slate-400">{ar ? 'فواتير غير مسددة' : 'Open invoices'}</p>
            <p className="mt-0.5 text-sm font-extrabold text-navy-900">{money(outstandingTotal)}</p>
            <p className="text-[8px] text-slate-400">{outstanding._count._all} {ar ? 'فاتورة' : 'invoices'}</p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel title={ar ? 'أداء الأطباء (زيارات مكتملة)' : 'Doctor performance (completed visits)'}>
          {doctors.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-start text-[10px]">
                <thead className="bg-slate-50 text-[8px] font-bold uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-start">{ar ? 'الطبيب' : 'Doctor'}</th>
                    <th className="px-3 py-2 text-start">{ar ? 'الزيارات' : 'Visits'}</th>
                    <th className="px-3 py-2 text-start">{ar ? 'قيمة الخدمات' : 'Service value'}</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((doctor, index) => (
                    <tr key={doctor.name} className="border-t border-slate-100">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="grid h-6 w-6 place-items-center rounded-md bg-blue-50 text-[8px] font-bold text-navy-800">{index + 1}</span>
                          <div>
                            <p className="font-bold text-navy-900">{doctor.name}</p>
                            <p className="text-[8px] text-slate-400">{doctor.specialty}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-navy-900">{doctor.visits}</td>
                      <td className="px-3 py-2.5 text-slate-500">{money(doctor.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[8px] text-slate-400">
                {ar ? 'قيمة الخدمات = سعر الخدمة المسجل في الموعد، وليست مدفوعات محصلة.' : 'Service value = the appointment service price, not collected payments.'}
              </p>
            </div>
          ) : (
            <EmptyState icon={<Stethoscope className="h-5 w-5" />} title={ar ? 'لا زيارات مكتملة في الفترة' : 'No completed visits in this period'} />
          )}
        </Panel>

        <Panel title={ar ? 'مزيج الخدمات' : 'Service mix'}>
          {services.length ? (
            <div className="space-y-2">
              {services.slice(0, 6).map((service) => (
                <div key={service.name}>
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="text-slate-500">{service.name}</span>
                    <span className="font-bold text-navy-900">{service.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-navy-800" style={{ width: `${serviceTotal ? (service.count / serviceTotal) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا بيانات' : 'No data'}</p>
          )}
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[9px] text-slate-500">
        <CalendarDays className="h-3.5 w-3.5 text-blue-500" />
        {ar ? 'هذه الأرقام محسوبة مباشرة من المواعيد والفواتير والمدفوعات المسجلة يدويًا.' : 'These figures are computed directly from appointments, invoices, and manually recorded payments.'}
        <span className="ms-auto flex items-center gap-1 text-slate-400">
          <Clock className="h-3 w-3" /> {formatDateInZone(now, organization.timezone, locale)}
        </span>
      </div>
      <p className="flex items-center gap-1 text-[9px] text-slate-400">
        <XCircle className="h-3 w-3" /> {ar ? 'لا تُعرض تقديرات أو نسب وهمية عند غياب البيانات.' : 'No estimated or fabricated percentages are shown when data is missing.'}
      </p>
    </div>
  );
}
