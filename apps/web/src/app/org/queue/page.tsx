import { prisma } from '@nabd/db';
import { formatTimeInZone, zonedDateKey, zonedDayRange } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgAppointments, type OrgAppointmentRow } from '@/components/portal/org-appointments';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgQueuePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/queue', 'queue:read');
  const now = new Date();
  const todayKey = zonedDateKey(now, organization.timezone);
  const { start, end } = zonedDayRange(todayKey, organization.timezone);

  const rows = await prisma.appointment.findMany({
    where: { organizationId: organization.id, startAt: { gte: start, lt: end } },
    orderBy: { startAt: 'asc' },
    include: {
      organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } } },
      doctorProfile: { include: { user: { select: { name: true } } } },
      service: { select: { name: true, price: true, currency: true } },
      branch: { select: { name: true } },
    },
  });

  const items: OrgAppointmentRow[] = rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    startAt: row.startAt.toISOString(),
    dateKey: todayKey,
    dateLabel: new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { timeZone: organization.timezone, day: 'numeric', month: 'short', numberingSystem: 'latn' }).format(row.startAt),
    timeLabel: formatTimeInZone(row.startAt, organization.timezone, 'en'),
    patientName: row.organizationPatient.patientProfile.user.name,
    patientPhone: row.organizationPatient.patientProfile.user.phone,
    doctorName: row.doctorProfile.user.name,
    serviceName: row.service.name,
    branchName: row.branch.name,
    status: row.status,
    reason: row.reason,
    amount: Number(row.service.price ?? 0),
    currency: row.service.currency,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'قائمة الانتظار المباشرة' : 'Live queue'}
        subtitle={ar ? `مواعيد اليوم في ${organization.name}. سجّل الوصول عند وصول المريض، ثم يبدأ الطبيب الزيارة.` : `Today at ${organization.name}. Check patients in when they arrive; the doctor starts the visit.`}
      />
      <OrgAppointments locale={locale} rows={items} todayKey={todayKey} />
    </div>
  );
}
